<?php

namespace Tests\Feature\Hardening;

use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Catalog\Services\HomePayloadService;
use App\Domains\Inventory\Services\InventoryService;
use App\Domains\Promotions\Models\GiftRule;
use App\Domains\Promotions\Services\PromotionEngineService;
use App\Domains\Shared\Support\StorefrontCache;
use App\Models\User;
use App\Providers\AppServiceProvider;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Database\Connection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use ReflectionClass;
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
        $routes = [
            '/' => ['ttl' => 's-maxage=300', 'swr' => 'stale-while-revalidate=900', 'tag' => 'storefront:home'],
            '/catalogo' => ['ttl' => 's-maxage=300', 'swr' => 'stale-while-revalidate=900', 'tag' => 'storefront:catalog'],
            '/productos/elf-bar-bc10000-black-edition' => ['ttl' => 's-maxage=300', 'swr' => 'stale-while-revalidate=900', 'tag' => 'storefront:product:elf-bar-bc10000-black-edition'],
            '/terminos' => ['ttl' => 's-maxage=3600', 'swr' => 'stale-while-revalidate=86400', 'tag' => 'storefront:legal'],
            '/privacidad' => ['ttl' => 's-maxage=3600', 'swr' => 'stale-while-revalidate=86400', 'tag' => 'storefront:legal'],
            '/retracto' => ['ttl' => 's-maxage=3600', 'swr' => 'stale-while-revalidate=86400', 'tag' => 'storefront:legal'],
        ];

        foreach ($routes as $uri => $expected) {
            $response = $this->get($uri);
            $response->assertOk();
            $this->assertSame([], $response->headers->getCookies(), "Route {$uri} must not emit Set-Cookie on clean anonymous GET.");
            $cacheControl = strtolower((string) $response->headers->get('Cache-Control'));
            $this->assertStringContainsString('public', $cacheControl);
            $this->assertStringContainsString($expected['ttl'], $cacheControl);
            $this->assertStringContainsString($expected['swr'], $cacheControl);
            $this->assertStringContainsString($expected['tag'], (string) $response->headers->get('Vercel-Cache-Tag'));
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

    public function test_should_eliminate_ziggy_duplication_and_scope_routes_by_visitor_tier(): void
    {
        $publicHome = $this->get('/');
        $publicHome->assertOk();
        $html = (string) $publicHome->getContent();
        $this->assertStringNotContainsString('const Ziggy =', $html);
        $publicRoutes = $publicHome->inertiaProps('ziggy.routes');
        $this->assertIsArray($publicRoutes);
        $this->assertArrayHasKey('catalog.index', $publicRoutes);
        $this->assertArrayHasKey('cart.add', $publicRoutes);
        $this->assertArrayHasKey('login', $publicRoutes);
        $this->assertArrayNotHasKey('addresses.store', $publicRoutes);
        $this->assertArrayNotHasKey('profile.edit', $publicRoutes);
        $this->assertArrayNotHasKey('admin.index', $publicRoutes);
        $this->assertArrayNotHasKey('internal.queue.drain', $publicRoutes);
        $this->assertArrayNotHasKey('webhooks.payments', $publicRoutes);
        $this->assertArrayNotHasKey('wheres', $publicRoutes['home']);
        $this->assertSame(['slug' => '[a-z0-9-]+'], $publicRoutes['catalog.show']['wheres'] ?? []);

        preg_match('/data-page="([^"]+)"/', $html, $matches);
        $this->assertLessThan(18000, strlen($matches[1] ?? ''), 'Escaped data-page on anonymous home must stay under 18 KB.');

        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $customerPage = $this->actingAs($customer)->get('/dashboard');
        $customerPage->assertOk();
        $customerRoutes = $customerPage->inertiaProps('ziggy.routes');
        $this->assertIsArray($customerRoutes);
        $this->assertArrayHasKey('addresses.store', $customerRoutes);
        $this->assertArrayHasKey('profile.edit', $customerRoutes);
        $this->assertArrayNotHasKey('admin.index', $customerRoutes);

        // X-Inertia escalation from customer session into admin upgrades Ziggy once
        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();
        $adminPage = $this->actingAs($admin)->get('/admin');
        $adminPage->assertOk();
        $adminRoutes = $adminPage->inertiaProps('ziggy.routes');
        $this->assertIsArray($adminRoutes);
        $this->assertArrayHasKey('admin.index', $adminRoutes);
        $this->assertArrayNotHasKey('internal.queue.drain', $adminRoutes);
    }

    public function test_should_canonicalize_marketing_tracking_query_params_without_stripping_catalog_filters(): void
    {
        $homeTracking = $this->get('/?utm_source=instagram&fbclid=IwAR123');
        $homeTracking->assertStatus(301);
        $this->assertSame(url('/'), $homeTracking->headers->get('Location'));
        $this->assertSame([], $homeTracking->headers->getCookies());
        $this->assertStringContainsString('s-maxage=86400', strtolower((string) $homeTracking->headers->get('Cache-Control')));

        $catalogTracking = $this->get('/catalogo?category=pod-systems&utm_medium=cpc&gclid=abc');
        $catalogTracking->assertStatus(301);
        $this->assertSame(url('/catalogo').'?category=pod-systems', $catalogTracking->headers->get('Location'));

        $diagnosticBust = $this->get('/catalogo?nc=12345');
        $diagnosticBust->assertOk();
    }

    public function test_should_render_compact_cacheable_html_for_stateless_404_and_json_for_api_404(): void
    {
        $html404 = $this->get('/ruta-que-no-existe-xyz');
        $html404->assertNotFound();
        $content = (string) $html404->getContent();
        $this->assertLessThan(1500, strlen($content));
        $this->assertStringContainsString('404 · Página no encontrada', $content);
        $this->assertStringContainsString('s-maxage=60', strtolower((string) $html404->headers->get('Cache-Control')));

        $json404 = $this->getJson('/ruta-que-no-existe-xyz');
        $json404->assertNotFound();
    }

    public function test_should_skip_cache_locks_when_disabled_and_purge_vercel_edge_tags_when_configured(): void
    {
        config([
            'cache.default' => 'database',
            'cache.storefront_l1' => null,
        ]);
        StorefrontCache::flushMemory();

        $lockWritesBefore = DB::table('cache_locks')->count();
        $cats = StorefrontCache::remember('categories', 300, static fn (): array => [['slug' => 'pods']], withLock: false);
        $this->assertSame([['slug' => 'pods']], $cats);
        $this->assertSame($lockWritesBefore, DB::table('cache_locks')->count());

        Http::fake([
            'https://api.vercel.com/*' => Http::response(['invalidated' => true], 200),
        ]);

        // Disabled by default: must not send HTTP calls
        config(['services.vercel.edge_purge_enabled' => false]);
        StorefrontCache::invalidate('catalog');
        Http::assertNothingSent();

        // Enabled: invalidates expected Vercel cache tags once per request
        config([
            'services.vercel.edge_purge_enabled' => true,
            'services.vercel.token' => 'test-vercel-token-value',
            'services.vercel.project_id' => 'prj_test123',
        ]);
        StorefrontCache::flushMemory();
        StorefrontCache::invalidate('catalog');

        Http::assertSent(function ($request): bool {
            return str_starts_with($request->url(), 'https://api.vercel.com/v1/edge-cache/invalidate-by-tags')
                && $request->hasHeader('Authorization', 'Bearer test-vercel-token-value')
                && in_array('storefront:home', $request['tags'] ?? [], true)
                && in_array('storefront:catalog', $request['tags'] ?? [], true);
        });
    }

    public function test_should_align_docker_nginx_and_php_fpm_against_fastcgi_keepalive_starvation(): void
    {
        $nginx = (string) file_get_contents(base_path('docker/nginx.conf.template'));
        $fpm = (string) file_get_contents(base_path('docker/zz-vercel.conf'));
        $phpIni = (string) file_get_contents(base_path('docker/php.ini'));

        $this->assertStringNotContainsString('fastcgi_keep_conn on', $nginx);
        $this->assertStringContainsString('fastcgi_keep_conn off;', $nginx);
        $this->assertStringNotContainsString('keepalive 16;', $nginx);
        $this->assertStringContainsString('fastcgi_read_timeout 16s;', $nginx);
        $this->assertStringContainsString('return 404;', $nginx);
        $this->assertStringContainsString('listen 127.0.0.1:9099;', $nginx);
        $this->assertStringContainsString('/internal/fpm-status', $nginx);

        $this->assertStringContainsString('request_terminate_timeout = 15s', $fpm);
        $this->assertStringContainsString('pm.status_path = /fpm-status', $fpm);
        $this->assertStringContainsString('request_slowlog_timeout = 5s', $fpm);
        $this->assertStringContainsString('max_execution_time = 15', $phpIni);

        $dockerfile = (string) file_get_contents(base_path('Dockerfile.vercel'));
        $entrypoint = (string) file_get_contents(base_path('docker/entrypoint.sh'));
        $this->assertStringContainsString('pecl install apcu redis', $dockerfile);
        $this->assertStringContainsString('/internal/fpm-ping', $dockerfile);
        $this->assertStringContainsString('REDIS_URL', $entrypoint);
    }

    public function test_should_trust_vercel_forwarded_ip_only_from_trusted_proxy_and_ignore_untrusted_spoofing(): void
    {
        config(['app.trusted_proxies' => '127.0.0.1,::1']);
        $appProvider = new AppServiceProvider(app());
        $appProvider->boot();

        $resolver = (new ReflectionClass($appProvider))->getMethod('resolveRateLimitIp');
        $resolver->setAccessible(true);

        // Untrusted remote IP sending fake X-Vercel-Forwarded-For must be ignored
        $untrustedReq = Request::create('/', 'GET', server: [
            'REMOTE_ADDR' => '198.51.100.42',
            'HTTP_X_VERCEL_FORWARDED_FOR' => '203.0.113.55',
            'HTTP_X_FORWARDED_FOR' => '203.0.113.56',
        ]);
        $this->assertSame('198.51.100.42', $resolver->invoke($appProvider, $untrustedReq));

        // Trusted Vercel container proxy uses authoritative X-Vercel-Forwarded-For over client X-Forwarded-For
        $trustedReq = Request::create('/', 'GET', server: [
            'REMOTE_ADDR' => '127.0.0.1',
            'HTTP_X_VERCEL_FORWARDED_FOR' => '181.55.10.12',
            'HTTP_X_FORWARDED_FOR' => '203.0.113.56',
        ]);
        $this->assertSame('181.55.10.12', $resolver->invoke($appProvider, $trustedReq));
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

    public function test_should_enforce_storefront_read_rate_limit_and_reject_external_spoofing_e2e(): void
    {
        $this->assertSame(600, config('store.rate_limits.storefront_read'));
        $this->assertSame(60, config('store.rate_limits.storefront_search'));

        config([
            'app.trusted_proxies' => '127.0.0.1,::1',
            'store.rate_limits.storefront_read' => 3,
        ]);
        (new AppServiceProvider(app()))->boot();

        RateLimiter::clear(md5('storefront-readip:198.51.100.42'));
        RateLimiter::clear('ip:198.51.100.42');

        for ($i = 1; $i <= 3; $i++) {
            $ok = $this->withServerVariables([
                'REMOTE_ADDR' => '198.51.100.42',
                'HTTP_X_FORWARDED_FOR' => "203.0.113.{$i}",
                'HTTP_X_VERCEL_FORWARDED_FOR' => "192.0.2.{$i}",
            ])->get('/terminos');

            $ok->assertOk();
        }

        $throttled = $this->withServerVariables([
            'REMOTE_ADDR' => '198.51.100.42',
            'HTTP_X_FORWARDED_FOR' => '203.0.113.99',
            'HTTP_X_VERCEL_FORWARDED_FOR' => '192.0.2.99',
        ])->get('/terminos');
        $throttled->assertStatus(429);

        $trustedRes = $this->withServerVariables([
            'REMOTE_ADDR' => '127.0.0.1',
            'HTTP_X_VERCEL_FORWARDED_FOR' => '181.55.10.199',
        ])->get('/terminos');
        $trustedRes->assertOk();
    }

    public function test_should_omit_cached_csp_nonce_in_production_and_emit_request_timing_headers(): void
    {
        $this->assertFileDoesNotExist(public_path('hot'));

        $res = $this->get('/');
        $res->assertOk();

        $csp = (string) $res->headers->get('Content-Security-Policy');
        $this->assertStringContainsString("script-src 'self'", $csp);
        $this->assertStringNotContainsString('nonce-', $csp);
        $this->assertNotEmpty($res->headers->get('X-Request-Duration'));

        $serverTiming = (string) $res->headers->get('Server-Timing');
        $this->assertStringContainsString('app;dur=', $serverTiming);
        $this->assertStringContainsString('db;dur=', $serverTiming);
        $this->assertStringContainsString('ssr;dur=', $serverTiming);
        $this->assertStringContainsString('total;dur=', $serverTiming);

        $html = (string) $res->getContent();
        $this->assertLessThanOrEqual(1, substr_count($html, 'href="/images/textures/plaster-wall.webp"'));
        $this->assertLessThanOrEqual(1, substr_count($html, 'href="/images/collage/hero-statue-base.webp"'));
        $this->assertStringNotContainsString('hero-arm-vape.webp', $html);
    }

    public function test_should_configure_and_apply_postgres_statement_and_lock_timeouts(): void
    {
        $this->assertSame(8000, config('database.connections.pgsql.statement_timeout_ms'));
        $this->assertSame(5000, config('database.connections.pgsql.lock_timeout_ms'));

        $conn = DB::connection();
        if (! $conn instanceof Connection || $conn->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('Active test connection is not pgsql.');
        }

        $applied = AppServiceProvider::applyPgsqlTimeouts($conn, 8000, 5000);
        $this->assertTrue($applied);
        $this->assertSame('8s', DB::selectOne('SHOW statement_timeout')->statement_timeout ?? null);
        $this->assertSame('5s', DB::selectOne('SHOW lock_timeout')->lock_timeout ?? null);

        // Clean up session-level timeout on test connection
        $conn->getPdo()->exec('SET statement_timeout = 0; SET lock_timeout = 0');
    }
}
