<?php

namespace Tests\Feature\Hardening;

use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Catalog\Services\HomePayloadService;
use App\Domains\Inventory\Services\InventoryService;
use App\Domains\Promotions\Models\GiftRule;
use App\Domains\Promotions\Services\PromotionEngineService;
use App\Domains\Shared\Support\StorefrontCache;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PerformanceAndCachingOptimizationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_should_serve_anonymous_storefront_pages_statelessly_with_edge_cache_headers_and_zero_cookies(): void
    {
        $routes = ['/', '/catalogo', '/productos/elf-bar-bc10000-black-edition', '/terminos', '/privacidad', '/retracto'];

        foreach ($routes as $uri) {
            $response = $this->get($uri);
            $response->assertOk();
            $this->assertSame([], $response->headers->getCookies(), "Route {$uri} must not emit Set-Cookie on clean anonymous GET.");
            $cacheControl = strtolower((string) $response->headers->get('Cache-Control'));
            $this->assertStringContainsString('public', $cacheControl);
            $this->assertStringContainsString('s-maxage=60', $cacheControl);
            $this->assertStringContainsString('stale-while-revalidate=300', $cacheControl);
            $vary = strtolower((string) $response->headers->get('Vary'));
            $this->assertStringContainsString('x-inertia', $vary);
            $this->assertStringNotContainsString('cookie', $vary);
            $this->assertTrue((bool) $response->inertiaProps('publicStorefrontCache'));
            $this->assertNull($response->inertiaProps('auth.user'));
            $this->assertSame(0, $response->inertiaProps('cart.itemsCount'));
        }
    }

    public function test_should_keep_stateful_and_inertia_navigation_private_and_bootstrap_context_cleanly(): void
    {
        $initialPage = $this->get('/')->assertOk()->viewData('page');
        $version = is_array($initialPage) ? ($initialPage['version'] ?? '') : '';

        // Inertia navigation request stays private
        $inertiaRes = $this->withHeaders(array_filter([
            'X-Inertia' => 'true',
            'X-Inertia-Version' => is_string($version) && $version !== '' ? $version : null,
        ]))->get('/');
        $inertiaRes->assertOk();
        $cacheControl = strtolower((string) $inertiaRes->headers->get('Cache-Control'));
        $this->assertStringContainsString('private', $cacheControl);
        $this->assertStringNotContainsString('s-maxage', $cacheControl);

        // Authenticated GET stays private (flush previous X-Inertia default header)
        $this->flushHeaders();
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $authHome = $this->actingAs($customer)->get('/');
        $authHome->assertOk();
        $this->assertFalse((bool) $authHome->inertiaProps('publicStorefrontCache'));
        $this->assertSame($customer->id, $authHome->inertiaProps('auth.user.id'));
        $this->assertStringContainsString('private', strtolower((string) $authHome->headers->get('Cache-Control')));

        // CSRF warm endpoint returns 204 and sets XSRF-TOKEN
        $csrfRes = $this->get('/storefront/csrf');
        $csrfRes->assertNoContent();
        $this->assertStringContainsString('no-store', strtolower((string) $csrfRes->headers->get('Cache-Control')));

        // Context endpoint returns customer auth and cart privately
        $ctxRes = $this->actingAs($customer)->getJson('/storefront/context');
        $ctxRes->assertOk()
            ->assertJsonPath('auth.user.id', $customer->id)
            ->assertJsonStructure(['auth' => ['user'], 'cart' => ['itemsCount'], 'ageGateAccepted', 'ageGateBlocked']);
        $this->assertStringContainsString('no-store', strtolower((string) $ctxRes->headers->get('Cache-Control')));
    }

    public function test_should_eliminate_ziggy_duplication_and_hide_admin_routes_on_public_pages(): void
    {
        $publicHome = $this->get('/');
        $publicHome->assertOk();
        $html = (string) $publicHome->getContent();
        $this->assertStringNotContainsString('const Ziggy =', $html);
        $routes = $publicHome->inertiaProps('ziggy.routes');
        $this->assertIsArray($routes);
        $this->assertArrayHasKey('catalog.index', $routes);
        $this->assertArrayNotHasKey('admin.index', $routes);
        $this->assertArrayNotHasKey('internal.queue.drain', $routes);
        $this->assertArrayNotHasKey('webhooks.payments', $routes);

        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();
        $adminPage = $this->actingAs($admin)->get('/admin');
        $adminPage->assertOk();
        $adminRoutes = $adminPage->inertiaProps('ziggy.routes');
        $this->assertIsArray($adminRoutes);
        $this->assertArrayHasKey('admin.index', $adminRoutes);
        $this->assertArrayNotHasKey('internal.queue.drain', $adminRoutes);
    }

    public function test_should_invalidate_gift_rules_and_home_payload_when_inventory_hits_zero(): void
    {
        config([
            'cache.default' => 'database',
            'cache.storefront_l1' => null,
        ]);
        StorefrontCache::flushMemory();

        /** @var GiftRule $giftRule */
        $giftRule = GiftRule::query()->with('giftVariant')->where('is_active', true)->firstOrFail();
        /** @var ProductVariant $giftVariant */
        $giftVariant = $giftRule->giftVariant;
        /** @var User $admin */
        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();

        $promoEngine = app(PromotionEngineService::class);
        $homePayload = app(HomePayloadService::class);

        $this->assertTrue(
            $promoEngine->activeGiftRules()->contains('id', $giftRule->id),
            'Seeded active gift rule should initially be available.'
        );
        $this->assertTrue(
            collect($homePayload->getPayload()['activeGifts'])->contains('id', $giftRule->id)
        );

        // Exhaust stock to 0 via InventoryService
        app(InventoryService::class)->adjustStock($giftVariant, 0, $admin, 'Agotado en prueba');
        StorefrontCache::flushMemory();

        $this->assertFalse(
            $promoEngine->activeGiftRules()->contains('id', $giftRule->id),
            'Depleting gift variant stock must immediately invalidate promotions cache.'
        );
        $this->assertFalse(
            collect($homePayload->getPayload()['activeGifts'])->contains('id', $giftRule->id),
            'Depleting gift variant stock must immediately remove gift from home payload cache.'
        );
    }

    public function test_should_serve_valid_sitemap_xml_and_non_empty_favicon(): void
    {
        $faviconPath = public_path('favicon.ico');
        $this->assertFileExists($faviconPath);
        $this->assertGreaterThan(100, filesize($faviconPath));

        $sitemap = $this->get('/sitemap.xml');
        $sitemap->assertOk();
        $this->assertSame([], $sitemap->headers->getCookies());
        $this->assertStringContainsString('application/xml', (string) $sitemap->headers->get('Content-Type'));
        $this->assertStringContainsString('/productos/elf-bar-bc10000-black-edition', (string) $sitemap->getContent());
    }

    public function test_should_cache_admin_overview_and_invalidate_on_mutations(): void
    {
        config([
            'cache.default' => 'database',
            'cache.storefront_l1' => null,
        ]);
        StorefrontCache::flushMemory();

        /** @var User $admin */
        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();
        $this->actingAs($admin)->get('/admin')->assertOk();

        StorefrontCache::flushMemory();
        $queries = [];
        DB::listen(static function ($q) use (&$queries): void {
            $queries[] = $q->sql;
        });

        $this->actingAs($admin)->get('/admin')->assertOk();
        $domainQueries = array_filter($queries, static fn (string $sql): bool => str_contains($sql, '"orders"')
            || str_contains($sql, '"coupons"')
            || str_contains($sql, '"shipping_rates"'));

        $this->assertCount(0, $domainQueries, 'Warm /admin overview must be served from StorefrontCache without domain queries.');
    }
}
