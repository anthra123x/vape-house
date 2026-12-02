<?php

namespace Tests\Feature\Hardening;

use App\Domains\Cart\Services\CartService;
use App\Domains\Catalog\Models\Product;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Orders\Actions\PlaceOrderAction;
use App\Domains\Orders\DTOs\PlaceOrderInputData;
use App\Domains\Orders\Models\Order;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Domains\Promotions\Services\PromotionEngineService;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Exceptions\DomainException;
use App\Domains\Shared\Support\MoneyCop;
use App\Domains\Shared\Support\StorefrontCache;
use App\Domains\Shipping\Models\ShippingRate;
use App\Models\User;
use App\Providers\AppServiceProvider;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ArchitectureHardeningAndComplianceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_should_mitigate_cache_stampede_and_populate_once(): void
    {
        config([
            'cache.default' => 'database',
            'cache.storefront_l1' => null,
        ]);
        StorefrontCache::flushMemory();

        $resolverCalls = 0;
        $first = StorefrontCache::remember('catalog:stampede_probe', 120, static function () use (&$resolverCalls): array {
            $resolverCalls++;

            return ['ok' => true, 'count' => 1];
        }, 'catalog');

        StorefrontCache::flushMemory();

        $second = StorefrontCache::remember('catalog:stampede_probe', 120, static function () use (&$resolverCalls): array {
            $resolverCalls++;

            return ['ok' => true, 'count' => 2];
        }, 'catalog');

        $this->assertSame(1, $resolverCalls);
        $this->assertSame($first, $second);
        $this->assertTrue(Cache::has('storefront:s3:catalog:v'.StorefrontCache::epoch('catalog').':catalog:stampede_probe'));
    }

    public function test_should_enforce_query_budgets_across_critical_routes(): void
    {
        config([
            'cache.default' => 'array',
            'cache.storefront_l1' => null,
        ]);
        StorefrontCache::flushMemory();

        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        /** @var User $admin */
        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();

        $budgets = [
            ['user' => null, 'uri' => '/', 'maxQueries' => 15],
            ['user' => null, 'uri' => '/catalogo', 'maxQueries' => 15],
            ['user' => null, 'uri' => '/productos/elf-bar-bc10000-black-edition', 'maxQueries' => 12],
            ['user' => null, 'uri' => '/terminos', 'maxQueries' => 6],
            ['user' => null, 'uri' => '/privacidad', 'maxQueries' => 6],
            ['user' => null, 'uri' => '/retracto', 'maxQueries' => 6],
            ['user' => $customer, 'uri' => '/dashboard', 'maxQueries' => 15],
            ['user' => $admin, 'uri' => '/admin', 'maxQueries' => 18],
        ];

        foreach ($budgets as $entry) {
            if ($entry['user'] !== null) {
                $this->actingAs($entry['user']);
            } else {
                auth()->logout();
            }

            StorefrontCache::flushMemory();
            DB::flushQueryLog();
            DB::enableQueryLog();
            $res = $this->get($entry['uri']);
            $queryCount = count(DB::getQueryLog());
            DB::disableQueryLog();

            $res->assertOk();
            $this->assertLessThanOrEqual(
                $entry['maxQueries'],
                $queryCount,
                "Route {$entry['uri']} exceeded query budget ({$queryCount} > {$entry['maxQueries']})."
            );
        }
    }

    public function test_should_log_lazy_loading_violations_in_production_without_crashing(): void
    {
        $originalEnv = app()['env'];
        app()['env'] = 'production';
        (new AppServiceProvider(app()))->boot();

        try {
            Log::spy();
            $products = Product::query()->limit(2)->get();
            // Access unloaded relation on multi-row collection to trigger lazy-loading violation logger
            $brandName = $products[0]->brand->name;

            $this->assertNotEmpty($brandName);
            Log::shouldHaveReceived('error')
                ->atLeast()
                ->once()
                ->withArgs(static fn (string $msg): bool => str_contains($msg, 'Attempted to lazy load'));
        } finally {
            app()['env'] = $originalEnv;
            (new AppServiceProvider(app()))->boot();
        }
    }

    public function test_should_reject_untrusted_proxy_forwarded_for_spoofing(): void
    {
        config(['app.trusted_proxies' => '127.0.0.1,::1']);
        (new AppServiceProvider(app()))->boot();

        // Untrusted remote IP trying to spoof X-Forwarded-For must be ignored
        $untrusted = $this->withServerVariables([
            'REMOTE_ADDR' => '198.51.100.42',
            'HTTP_X_FORWARDED_FOR' => '203.0.113.99',
        ])->get('/healthz');
        $untrusted->assertOk();
        $this->assertSame('198.51.100.42', request()->ip());

        // Trusted loopback proxy forwarding real client IP must be honored
        $trusted = $this->withServerVariables([
            'REMOTE_ADDR' => '127.0.0.1',
            'HTTP_X_FORWARDED_FOR' => '203.0.113.99',
        ])->get('/healthz');
        $trusted->assertOk();
        $this->assertSame('203.0.113.99', request()->ip());
    }

    public function test_should_block_online_payments_in_production_without_webhook_secret_but_allow_contraentrega(): void
    {
        $originalEnv = app()['env'];
        app()['env'] = 'production';
        config(['services.payments.webhook_secret' => null]);

        try {
            $gateway = app(PaymentGatewayInterface::class);
            $this->assertFalse($gateway->isProductionReady());
            $this->assertFalse($gateway->supportsMethod(PaymentMethod::WompiPse));
            $this->assertTrue($gateway->supportsMethod(PaymentMethod::Contraentrega));

            $user = User::factory()->create(['age_verified_at' => now()]);
            $variant = ProductVariant::query()->where('stock_quantity', '>=', 2)->firstOrFail();
            $rate = ShippingRate::query()->where('is_active', true)->firstOrFail();

            $req = Request::create('/checkout', 'POST');
            $req->setUserResolver(static fn () => $user);
            app(CartService::class)->addItem($req, $variant->id, 1);

            $this->expectException(DomainException::class);
            app(PlaceOrderAction::class)->execute($req, $user, new PlaceOrderInputData(
                idempotencyKey: (string) Str::uuid(),
                shippingRateId: $rate->id,
                paymentMethod: PaymentMethod::WompiPse,
                recipientName: 'Cliente Prod',
                phone: '3001112233',
                department: 'Bogotá D.C.',
                city: 'Bogotá',
                addressLine: 'Calle 10 # 1-2',
                neighborhood: null,
                notes: null,
                birthDate: null,
                pointsToRedeem: 0,
                saveAddress: false,
                addressLabel: null,
                documentType: 'CC',
                documentId: '1020304050',
            ));
        } finally {
            app()['env'] = $originalEnv;
        }
    }

    public function test_should_enforce_sic_double_age_verification_httponly_cookie_and_legal_pages(): void
    {
        // Legal pages render NIT, Razón Social, IVA, Retracto & Habeas Data
        $this->get('/terminos')->assertOk()->assertInertia(fn (Assert $page) => $page->component('legal/terms', false)->has('store.legal'));
        $this->get('/privacidad')->assertOk()->assertInertia(fn (Assert $page) => $page->component('legal/privacy', false)->has('store.legal'));
        $this->get('/retracto')->assertOk()->assertInertia(fn (Assert $page) => $page->component('legal/retract', false)->has('store.legal'));

        // Empty or underage birth_date on age gate must fail and lock session
        $this->post('/verificacion-edad', [])->assertSessionHasErrors('birth_date');

        $underageRes = $this->from('/')->post('/verificacion-edad', [
            'birth_date' => now()->subYears(16)->toDateString(),
        ]);
        $underageRes->assertSessionHasErrors('birth_date');
        $this->get('/')->assertOk();
        $this->assertTrue((bool) $this->get('/')->inertiaProps('ageGateBlocked'));
        $this->assertFalse((bool) $this->get('/')->inertiaProps('ageGateAccepted'));

        // Adult verification issues httpOnly encrypted cookie and unlocks session
        $adultRes = $this->from('/')->post('/verificacion-edad', [
            'birth_date' => '1995-05-15',
        ]);
        $adultRes->assertRedirect('/');
        $cookie = collect($adultRes->headers->getCookies())
            ->first(static fn ($c): bool => $c->getName() === 'vaprz_age_18');
        $this->assertNotNull($cookie);
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertTrue((bool) $this->get('/')->inertiaProps('ageGateAccepted'));
        $this->assertFalse((bool) $this->get('/')->inertiaProps('ageGateBlocked'));

        // Registration rejects underage birth_date and missing privacy acceptance
        $this->post('/register', [
            'name' => 'Menor Test',
            'email' => 'menor@example.com',
            'birth_date' => now()->subYears(17)->toDateString(),
            'accept_privacy' => false,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ])->assertSessionHasErrors(['birth_date', 'accept_privacy']);
    }

    public function test_should_persist_document_id_included_iva_and_respect_promotions_flag(): void
    {
        $split = MoneyCop::splitIncludedIva(119000, 19);
        $this->assertSame(100000, $split['baseCop']);
        $this->assertSame(19000, $split['ivaCop']);

        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $variant = ProductVariant::query()->where('sku', 'OXVA-PRO-BLK')->firstOrFail(); // 165.000 COP
        $rate = ShippingRate::query()->firstOrFail();

        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1]);

        // Missing document_id or accept_legal must be rejected at checkout
        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $rate->id,
            'payment_method' => PaymentMethod::Contraentrega->value,
            'recipient_name' => 'Mateo Rojas',
            'phone' => '3205550199',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 7 # 54-32',
            'confirm_age' => true,
        ])->assertSessionHasErrors(['document_id', 'accept_legal']);

        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $rate->id,
            'payment_method' => PaymentMethod::Contraentrega->value,
            'recipient_name' => 'Mateo Rojas',
            'phone' => '3205550199',
            'document_type' => 'CC',
            'document_id' => '1099887766',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 7 # 54-32',
            'save_address' => false,
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertRedirect();

        /** @var Order $order */
        $order = Order::query()->latest('id')->firstOrFail();
        $this->assertSame('CC', $order->document_type);
        $this->assertSame('1099887766', $order->document_id);
        $this->assertNotNull($order->legal_accepted_at);
        $this->assertSame(19, $order->tax_rate_percent);
        $this->assertSame(MoneyCop::splitIncludedIva($order->subtotal_cop, 19)['ivaCop'], $order->tax_cop);

        // Compliance flag disables coupons & loyalty points cleanly
        config(['store.promotions_enabled' => false]);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1]);
        $this->post('/carrito/cupon', ['code' => 'BOGOTA15'])->assertSessionHasErrors('coupon_code');
        $this->assertSame([], app(PromotionEngineService::class)->activeHomeCoupons());
    }

    public function test_should_protect_queue_drain_endpoint_report_stale_jobs_and_emit_request_id(): void
    {
        $res = $this->get('/healthz');
        $res->assertOk();
        $this->assertNotEmpty($res->headers->get('X-Request-Id'));

        config(['services.payments.cron_secret' => null]);
        $this->postJson('/internal/queue/drain')->assertStatus(503);

        config(['services.payments.cron_secret' => 'super-strong-cron-secret-token-24chars']);
        $this->postJson('/internal/queue/drain', [], ['Authorization' => 'Bearer wrong-token'])->assertStatus(401);
        $this->postJson('/internal/queue/drain', [], ['Authorization' => 'Bearer super-strong-cron-secret-token-24chars'])
            ->assertOk();

        // Stale unreserved database job (>5 min) must degrade /healthz
        config(['queue.default' => 'database']);
        DB::table('jobs')->insert([
            'queue' => 'default',
            'payload' => '{}',
            'attempts' => 0,
            'reserved_at' => null,
            'available_at' => time() - 600,
            'created_at' => time() - 600,
        ]);

        $this->getJson('/healthz')
            ->assertStatus(503)
            ->assertJson([
                'status' => 'degraded',
                'checks' => ['queue' => 'degraded'],
            ]);
    }
}
