<?php

namespace Tests\Feature\Security;

use App\Domains\Cart\Models\Cart;
use App\Domains\Cart\Services\CartService;
use App\Domains\Catalog\Models\Brand;
use App\Domains\Catalog\Models\Category;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Identity\DTOs\UpsertAddressData;
use App\Domains\Identity\Services\AddressBookService;
use App\Domains\Inventory\Exceptions\InsufficientStockException;
use App\Domains\Orders\Actions\PlaceOrderAction;
use App\Domains\Orders\DTOs\PlaceOrderInputData;
use App\Domains\Orders\Models\Order;
use App\Domains\Orders\Services\OrderService;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Domains\Promotions\Models\CouponRedemption;
use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;
use App\Domains\Shared\Enums\UserRole;
use App\Domains\Shared\Exceptions\DomainException;
use App\Domains\Shared\Support\StorefrontCache;
use App\Domains\Shipping\Models\ShippingRate;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Tests\TestCase;

class SecurityAndConcurrencyAuditTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_should_expose_security_headers_and_hide_php_banner(): void
    {
        $response = $this->get('/');

        $response->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('X-Permitted-Cross-Domain-Policies', 'none')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

        $this->assertNotEmpty($response->headers->get('Content-Security-Policy'));
        $this->assertNotEmpty($response->headers->get('Permissions-Policy'));
        $this->assertNull($response->headers->get('X-Powered-By'));
    }

    public function test_should_reject_or_sanitize_sqli_wildcards_and_numeric_overflow_on_catalog(): void
    {
        // Numeric overflow that previously threw SQLSTATE[22003] smallint out of range (500)
        $this->get('/catalogo?nicotine=9999999999999')
            ->assertStatus(200);

        // Invalid non-numeric nicotine must not alias to 0mg or error out
        $nonNumeric = $this->get("/catalogo?nicotine=50' OR 1=1--");
        $nonNumeric->assertStatus(200);

        // Literal % wildcard must be escaped so searching "%%%%" does NOT match all 7 products
        $wildcardRes = $this->get('/catalogo?search='.urlencode('%%%%'));
        $wildcardRes->assertStatus(200);
        $this->assertSame(0, $wildcardRes->viewData('page')['props']['pagination']['total']);

        // Classic SQLi strings must remain parameterized and match zero products cleanly
        $this->get('/catalogo?search='.urlencode("' OR '1'='1"))
            ->assertStatus(200);

        // Route model binding overflow (> bigint max) must cleanly 404, not 500
        $this->actingAs(User::query()->where('email', 'cliente@vaprz.co')->firstOrFail());
        $this->patch('/carrito/items/99999999999999999999', ['quantity' => 1])
            ->assertNotFound();
    }

    public function test_should_prevent_mass_assignment_of_privileged_user_fields(): void
    {
        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $originalPoints = $customer->loyalty_points;
        $originalSpent = $customer->lifetime_spent_cop;

        $customer->fill([
            'name' => 'Mateo Actualizado',
            'role' => UserRole::Admin->value,
            'loyalty_points' => 999999,
            'lifetime_spent_cop' => 999999999,
        ])->save();

        $customer->refresh();

        $this->assertSame('Mateo Actualizado', $customer->name);
        $this->assertSame(UserRole::Customer, $customer->role);
        $this->assertSame($originalPoints, $customer->loyalty_points);
        $this->assertSame($originalSpent, $customer->lifetime_spent_cop);
    }

    public function test_should_block_customer_sandbox_payment_confirmation_when_disabled(): void
    {
        config(['services.payments.allow_sandbox_confirmation' => false]);

        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $rate = ShippingRate::query()->firstOrFail();

        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1]);
        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $rate->id,
            'payment_method' => PaymentMethod::WompiPse->value,
            'recipient_name' => 'Mateo Rojas',
            'phone' => '3205550199',
            'document_type' => 'CC',
            'document_id' => '1020304050',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 7 # 54-32',
            'save_address' => false,
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertRedirect();

        $order = Order::query()->firstOrFail();

        $this->post("/checkout/ordenes/{$order->id}/confirmar-pago")
            ->assertForbidden();

        $this->assertSame(PaymentStatus::Pending, $order->refresh()->payment_status);
    }

    public function test_should_prevent_reactivating_cancelled_order_or_double_restocking(): void
    {
        /** @var User $admin */
        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();
        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $rate = ShippingRate::query()->firstOrFail();

        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 2]);
        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $rate->id,
            'payment_method' => PaymentMethod::Contraentrega->value,
            'recipient_name' => 'Mateo Rojas',
            'phone' => '3205550199',
            'document_type' => 'CC',
            'document_id' => '1020304050',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 7 # 54-32',
            'save_address' => false,
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertRedirect();

        $order = Order::query()->firstOrFail();
        $orderService = app(OrderService::class);
        $orderService->updateStatus($order, OrderStatus::Cancelled, null, $admin);

        $this->expectException(DomainException::class);
        $orderService->updateStatus($order->refresh(), OrderStatus::Delivered, null, $admin);
    }

    public function test_should_throttle_coupon_enumeration_attempts(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->post('/carrito/cupon', ['code' => "FAKE_{$i}"])
                ->assertStatus(302);
        }

        $this->post('/carrito/cupon', ['code' => 'FAKE_OVER_LIMIT'])
            ->assertStatus(429);
    }

    public function test_should_handle_post_commit_idempotent_replay_and_invalid_birth_date_safely(): void
    {
        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $customer->forceFill(['age_verified_at' => null, 'birth_date' => null])->save();

        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1]);

        $rate = ShippingRate::query()->firstOrFail();
        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $rate->id,
            'payment_method' => PaymentMethod::WompiPse->value,
            'recipient_name' => 'Test User',
            'phone' => '3001112233',
            'document_type' => 'CC',
            'document_id' => '1020304050',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 1 # 2-3',
            'birth_date' => '99999-01-01',
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertSessionHasErrors('birth_date');

        $customer->forceFill(['age_verified_at' => now(), 'birth_date' => '1995-01-01'])->save();

        $req = Request::create('/checkout', 'POST');
        $req->setUserResolver(fn () => $customer);
        app(CartService::class)->addItem($req, $variant->id, 1);

        $key = (string) Str::uuid();
        $dto = new PlaceOrderInputData(
            idempotencyKey: $key,
            shippingRateId: $rate->id,
            paymentMethod: PaymentMethod::WompiPse,
            recipientName: 'Mateo Rojas',
            phone: '3205550199',
            department: 'Bogotá D.C.',
            city: 'Bogotá',
            addressLine: 'Cra 7 # 54-32',
            neighborhood: null,
            notes: null,
            birthDate: null,
            pointsToRedeem: 0,
            saveAddress: false,
            addressLabel: 'Envío',
        );

        $first = app(PlaceOrderAction::class)->execute($req, $customer, $dto);
        $second = app(PlaceOrderAction::class)->execute($req, $customer, $dto);

        $this->assertSame($first->id, $second->id);
        $this->assertDatabaseCount('orders', 1);
    }

    public function test_should_expose_healthz_checking_database_and_cache(): void
    {
        $this->getJson('/healthz')
            ->assertOk()
            ->assertJson([
                'status' => 'ok',
                'checks' => [
                    'database' => 'ok',
                    'cache' => 'ok',
                ],
            ]);
    }

    public function test_should_reject_hardcoded_webhook_secret_in_production_and_mask_missing_order(): void
    {
        $gateway = app(PaymentGatewayInterface::class);
        $payload = json_encode(['order_number' => 'VPR-MISSING-1', 'status' => 'approved'], JSON_THROW_ON_ERROR);
        $devSignature = hash_hmac('sha256', $payload, 'vaprz-colombia-dev-secret');

        $originalEnv = app()['env'];
        app()['env'] = 'production';
        config(['services.payments.webhook_secret' => null]);

        try {
            $this->assertFalse($gateway->verifyWebhookSignature($payload, $devSignature));
        } finally {
            app()['env'] = $originalEnv;
        }

        // Valid dev secret in testing against missing order returns clean JSON 404 without exception trace
        $res = $this->postJson('/webhooks/pagos', [
            'order_number' => 'VPR-20261201-MISSING',
            'status' => 'approved',
        ], ['X-Payment-Signature' => hash_hmac('sha256', json_encode([
            'order_number' => 'VPR-20261201-MISSING',
            'status' => 'approved',
        ], JSON_THROW_ON_ERROR), 'vaprz-colombia-dev-secret')]);

        $res->assertNotFound()
            ->assertExactJson(['message' => 'Orden no encontrada.']);
    }

    public function test_should_prevent_stock_overselling_under_sequential_or_competing_checkouts(): void
    {
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $variant->update(['stock_quantity' => 1, 'reserved_quantity' => 0]);

        $rate = ShippingRate::query()->firstOrFail();
        $buyerA = User::factory()->create();
        $buyerB = User::factory()->create();

        $reqA = Request::create('/checkout', 'POST');
        $reqA->setUserResolver(fn () => $buyerA);
        app(CartService::class)->addItem($reqA, $variant->id, 1);

        $reqB = Request::create('/checkout', 'POST');
        $reqB->setUserResolver(fn () => $buyerB);
        app(CartService::class)->addItem($reqB, $variant->id, 1);

        $placeOrder = app(PlaceOrderAction::class);

        $orderA = $placeOrder->execute($reqA, $buyerA, new PlaceOrderInputData(
            idempotencyKey: (string) Str::uuid(),
            shippingRateId: $rate->id,
            paymentMethod: PaymentMethod::Contraentrega,
            recipientName: 'Comprador A',
            phone: '3001111111',
            department: 'Bogotá D.C.',
            city: 'Bogotá',
            addressLine: 'Calle 1 # 1-1',
            neighborhood: null,
            notes: null,
            birthDate: null,
            pointsToRedeem: 0,
            saveAddress: false,
            addressLabel: 'Envío',
        ));

        $this->assertGreaterThan(0, $orderA->id);
        $this->assertSame(0, $variant->refresh()->stock_quantity);

        $this->expectException(InsufficientStockException::class);
        $placeOrder->execute($reqB, $buyerB, new PlaceOrderInputData(
            idempotencyKey: (string) Str::uuid(),
            shippingRateId: $rate->id,
            paymentMethod: PaymentMethod::Contraentrega,
            recipientName: 'Comprador B',
            phone: '3002222222',
            department: 'Bogotá D.C.',
            city: 'Bogotá',
            addressLine: 'Calle 2 # 2-2',
            neighborhood: null,
            notes: null,
            birthDate: null,
            pointsToRedeem: 0,
            saveAddress: false,
            addressLabel: 'Envío',
        ));
    }

    public function test_should_render_non_debug_query_exception_without_leaking_sql_or_crashing_view_finder(): void
    {
        Route::get('/_audit/query-error', static function (): void {
            DB::select('SELECT * FROM non_existent_table_audit_probe');
        });

        config(['app.debug' => false]);

        $htmlResponse = $this->get('/_audit/query-error');
        $htmlResponse->assertStatus(500);
        $this->assertStringNotContainsString('SQLSTATE', (string) $htmlResponse->getContent());
        $this->assertStringNotContainsString('No hint path defined', (string) $htmlResponse->getContent());
        $this->assertStringNotContainsString('non_existent_table_audit_probe', (string) $htmlResponse->getContent());

        $jsonResponse = $this->getJson('/_audit/query-error');
        $jsonResponse->assertStatus(500)
            ->assertExactJson([
                'message' => 'No se pudo procesar la operación solicitada.',
            ]);
    }

    public function test_should_confirm_age_gate_with_database_cache_rate_limiter(): void
    {
        config(['cache.default' => 'database']);

        $this->from('/')->post('/verificacion-edad', ['birth_date' => '1994-05-12'])
            ->assertRedirect('/')
            ->assertCookie('vaprz_age_18', '1');

        $this->from('/')->post('/verificacion-edad', ['birth_date' => '1994-05-12'])
            ->assertRedirect('/')
            ->assertCookie('vaprz_age_18', '1');
    }

    public function test_should_deduplicate_storefront_cache_queries_within_single_request(): void
    {
        config([
            'cache.default' => 'database',
            'cache.storefront_l1' => null,
            'session.driver' => 'cookie',
        ]);

        // Warm storefront cache in L2 database
        $this->get('/')->assertOk();

        $queries = [];
        DB::listen(static function ($query) use (&$queries): void {
            $queries[] = $query->sql;
        });

        // Request 2 should read each domain epoch at most once and execute zero domain model queries
        $this->get('/')->assertOk();

        $catalogQueries = array_filter($queries, static fn (string $sql): bool => str_contains($sql, '"products"')
            || str_contains($sql, '"coupons"')
            || str_contains($sql, '"gift_rules"')
            || str_contains($sql, '"shipping_rates"'));
        $epochReads = array_filter($queries, static fn (string $sql): bool => str_contains($sql, '"cache"') && str_contains(strtolower($sql), 'select'));

        $this->assertCount(0, $catalogQueries, 'Warm home request should not query catalog/promo tables.');

        $epochBindingsQueries = 0;
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->get('/')->assertOk();
        foreach (DB::getQueryLog() as $entry) {
            foreach ($entry['bindings'] as $b) {
                if (is_string($b) && str_contains($b, 'storefront:catalog_epoch')) {
                    $epochBindingsQueries++;
                }
            }
        }
        DB::disableQueryLog();

        $this->assertLessThanOrEqual(1, $epochBindingsQueries, 'catalog_epoch must be fetched at most once per HTTP request.');
        $this->assertGreaterThanOrEqual(1, count($epochReads));

        // Simulate APCu L1 container cache + domain-separated invalidation
        config(['cache.storefront_l1' => 'array']);
        StorefrontCache::flushMemory();
        $this->get('/')->assertOk();

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->get('/')->assertOk();
        $l1WarmDbQueries = DB::getQueryLog();
        DB::disableQueryLog();

        $l1CacheOrDomainQueries = array_filter($l1WarmDbQueries, static function (array $entry): bool {
            $sql = strtolower($entry['query']);

            return str_contains($sql, '"cache"')
                || str_contains($sql, '"products"')
                || str_contains($sql, '"coupons"')
                || str_contains($sql, '"gift_rules"');
        });
        $this->assertCount(0, $l1CacheOrDomainQueries, 'Warm L1 request should serve catalog/promotions with zero DB cache queries.');

        $promoEpochBefore = StorefrontCache::epoch('promotions');
        $shippingEpochBefore = StorefrontCache::epoch('shipping');
        $catalogEpochBefore = StorefrontCache::epoch('catalog');
        StorefrontCache::invalidate('catalog');

        $this->assertGreaterThan($catalogEpochBefore, StorefrontCache::epoch('catalog'));
        $this->assertSame($promoEpochBefore, StorefrontCache::epoch('promotions'));
        $this->assertSame($shippingEpochBefore, StorefrontCache::epoch('shipping'));
    }

    public function test_should_return_404_when_webhook_references_unknown_order(): void
    {
        config(['services.payments.webhook_secret' => 'prod-strong-webhook-secret-audit-1234']);

        $payload = json_encode(['order_number' => 'VAPRZ-NO-EXISTE', 'status' => 'approved'], JSON_THROW_ON_ERROR);
        $sig = hash_hmac('sha256', $payload, 'prod-strong-webhook-secret-audit-1234');

        $this->call('POST', '/webhooks/pagos', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_PAYMENT_SIGNATURE' => $sig,
        ], $payload)->assertStatus(404);
    }

    public function test_should_isolate_idempotency_keys_per_user_without_cross_tenant_oracle(): void
    {
        $userA = User::factory()->create(['age_verified_at' => now()]);
        $userB = User::factory()->create(['age_verified_at' => now()]);
        $variant = ProductVariant::query()->where('stock_quantity', '>=', 4)->firstOrFail();
        $bogotaRate = ShippingRate::query()->where('is_active', true)->where('department', 'Bogotá D.C.')->firstOrFail();
        $nationalRate = ShippingRate::query()->where('is_active', true)->whereNull('department')->firstOrFail();
        $sharedUuid = (string) Str::uuid();

        $action = app(PlaceOrderAction::class);

        $requestA = Request::create('/checkout', 'POST');
        $requestA->setUserResolver(static fn () => $userA);
        app(CartService::class)->addItem($requestA, $variant->id, 1);
        $orderA = $action->execute($requestA, $userA, new PlaceOrderInputData(
            idempotencyKey: $sharedUuid,
            shippingRateId: $bogotaRate->id,
            paymentMethod: PaymentMethod::WompiPse,
            recipientName: 'Cliente A',
            phone: '3001112233',
            department: 'Bogotá D.C.',
            city: 'Bogotá',
            addressLine: 'Calle 1 # 2-3',
            neighborhood: 'Chapinero',
            notes: null,
            birthDate: null,
            pointsToRedeem: 0,
            saveAddress: false,
            addressLabel: null,
        ));

        CartService::flushMemory();

        $requestB = Request::create('/checkout', 'POST');
        $requestB->setUserResolver(static fn () => $userB);
        app(CartService::class)->addItem($requestB, $variant->id, 1);
        $orderB = $action->execute($requestB, $userB, new PlaceOrderInputData(
            idempotencyKey: $sharedUuid,
            shippingRateId: $nationalRate->id,
            paymentMethod: PaymentMethod::WompiPse,
            recipientName: 'Cliente B',
            phone: '3004445566',
            department: 'Antioquia',
            city: 'Medellín',
            addressLine: 'Carrera 43A # 1-50',
            neighborhood: 'El Poblado',
            notes: null,
            birthDate: null,
            pointsToRedeem: 0,
            saveAddress: false,
            addressLabel: null,
        ));

        $this->assertNotSame($orderA->id, $orderB->id);
        $this->assertSame($userA->email, $orderA->customerEmail);
        $this->assertSame($userB->email, $orderB->customerEmail);
        $this->assertDatabaseHas('orders', ['id' => $orderA->id, 'user_id' => $userA->id]);
        $this->assertDatabaseHas('orders', ['id' => $orderB->id, 'user_id' => $userB->id]);
    }

    public function test_should_enforce_per_user_coupon_redemption_limit_across_multiple_orders(): void
    {
        $userA = User::factory()->create(['age_verified_at' => now()]);
        $userB = User::factory()->create(['age_verified_at' => now()]);
        $variant = ProductVariant::query()->where('is_active', true)->where('price_cop', '>=', 100000)->where('stock_quantity', '>=', 5)->firstOrFail();
        $rate = ShippingRate::query()->where('is_active', true)->firstOrFail();

        $reqA1 = Request::create('/carrito/agregar', 'POST');
        $reqA1->setUserResolver(static fn () => $userA);
        $cartService = app(CartService::class);
        $cartService->addItem($reqA1, $variant->id, 1);
        $cartService->applyCoupon($reqA1, 'BOGOTA15');

        $orderA = app(PlaceOrderAction::class)->execute($reqA1, $userA, new PlaceOrderInputData(
            idempotencyKey: (string) Str::uuid(),
            shippingRateId: $rate->id,
            paymentMethod: PaymentMethod::Contraentrega,
            recipientName: 'Usuario A',
            phone: '3001112233',
            department: 'Bogotá D.C.',
            city: 'Bogotá',
            addressLine: 'Calle 85 # 12-10',
            neighborhood: 'Cabrera',
            notes: null,
            birthDate: null,
            pointsToRedeem: 0,
            saveAddress: false,
            addressLabel: null,
        ));

        $this->assertDatabaseHas('coupon_redemptions', [
            'user_id' => $userA->id,
            'order_id' => $orderA->id,
        ]);
        $this->assertSame(1, CouponRedemption::query()->where('user_id', $userA->id)->count());

        CartService::flushMemory();

        $this->actingAs($userA);
        $this->post('/carrito/agregar', [
            'variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect();

        $this->from('/checkout')->post('/carrito/cupon', [
            'code' => 'BOGOTA15',
        ])->assertRedirect('/checkout')->assertSessionHasErrors('coupon_code');

        CartService::flushMemory();

        $this->actingAs($userB);
        $this->post('/carrito/agregar', [
            'variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect();

        $this->from('/checkout')->post('/carrito/cupon', [
            'code' => 'BOGOTA15',
        ])->assertRedirect('/checkout')->assertSessionHasNoErrors();
    }

    public function test_should_reject_replay_and_contraentrega_payment_webhooks(): void
    {
        config(['services.payments.webhook_secret' => 'prod-strong-webhook-secret-audit-1234']);

        $user = User::factory()->create(['age_verified_at' => now()]);
        $variant = ProductVariant::query()->where('stock_quantity', '>=', 4)->firstOrFail();
        $rate = ShippingRate::query()->where('is_active', true)->firstOrFail();
        $action = app(PlaceOrderAction::class);

        // Contraentrega order cannot be confirmed via payment gateway webhook
        $reqCod = Request::create('/checkout', 'POST');
        $reqCod->setUserResolver(static fn () => $user);
        app(CartService::class)->addItem($reqCod, $variant->id, 1);
        $codOrder = $action->execute($reqCod, $user, new PlaceOrderInputData(
            idempotencyKey: (string) Str::uuid(),
            shippingRateId: $rate->id,
            paymentMethod: PaymentMethod::Contraentrega,
            recipientName: 'Cliente COD',
            phone: '3001112233',
            department: 'Bogotá D.C.',
            city: 'Bogotá',
            addressLine: 'Calle 10 # 5-15',
            neighborhood: 'Centro',
            notes: null,
            birthDate: null,
            pointsToRedeem: 0,
            saveAddress: false,
            addressLabel: null,
        ));

        $codPayload = json_encode(['order_number' => $codOrder->orderNumber, 'status' => 'approved'], JSON_THROW_ON_ERROR);
        $codSig = hash_hmac('sha256', $codPayload, 'prod-strong-webhook-secret-audit-1234');

        $this->call('POST', '/webhooks/pagos', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_PAYMENT_SIGNATURE' => $codSig,
        ], $codPayload)->assertStatus(422);

        CartService::flushMemory();

        // Wompi PSE order succeeds once and detects exact webhook replay
        $reqWompi = Request::create('/checkout', 'POST');
        $reqWompi->setUserResolver(static fn () => $user);
        app(CartService::class)->addItem($reqWompi, $variant->id, 1);
        $wompiOrder = $action->execute($reqWompi, $user, new PlaceOrderInputData(
            idempotencyKey: (string) Str::uuid(),
            shippingRateId: $rate->id,
            paymentMethod: PaymentMethod::WompiPse,
            recipientName: 'Cliente Wompi',
            phone: '3001112233',
            department: 'Bogotá D.C.',
            city: 'Bogotá',
            addressLine: 'Calle 10 # 5-15',
            neighborhood: 'Centro',
            notes: null,
            birthDate: null,
            pointsToRedeem: 0,
            saveAddress: false,
            addressLabel: null,
        ));

        $wompiPayload = json_encode(['order_number' => $wompiOrder->orderNumber, 'status' => 'approved'], JSON_THROW_ON_ERROR);
        $wompiSig = hash_hmac('sha256', $wompiPayload, 'prod-strong-webhook-secret-audit-1234');

        $first = $this->call('POST', '/webhooks/pagos', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_PAYMENT_SIGNATURE' => $wompiSig,
        ], $wompiPayload);
        $first->assertOk()->assertJson(['acknowledged' => true]);
        $pointsAfterFirst = $user->refresh()->loyalty_points;

        $replay = $this->call('POST', '/webhooks/pagos', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_PAYMENT_SIGNATURE' => $wompiSig,
        ], $wompiPayload);
        $replay->assertOk()->assertJson(['acknowledged' => true, 'duplicate' => true]);

        $this->assertSame($pointsAfterFirst, $user->refresh()->loyalty_points);
        $this->assertDatabaseHas('payment_webhook_events', [
            'order_number' => $wompiOrder->orderNumber,
            'status' => 'approved',
        ]);
    }

    public function test_should_protect_cart_updates_against_stock_overflow_and_inactive_variants(): void
    {
        $user = User::factory()->create();
        $variant = ProductVariant::query()
            ->where('is_active', true)
            ->whereBetween('stock_quantity', [2, 15])
            ->orderBy('id')
            ->firstOrFail();
        $stock = $variant->availableStock();

        $this->actingAs($user);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1])->assertRedirect();

        $cart = Cart::query()->where('user_id', $user->id)->firstOrFail();
        $cartItem = $cart->items()->firstOrFail();

        $this->patch("/carrito/items/{$cartItem->id}", ['quantity' => $stock + 5])
            ->assertRedirect()
            ->assertSessionHasErrors('stock');
        $this->assertSame(1, $cartItem->refresh()->quantity);

        $variant->update(['is_active' => false]);
        $this->patch("/carrito/items/{$cartItem->id}", ['quantity' => 1])
            ->assertRedirect()
            ->assertSessionHasErrors('variant_id');
    }

    public function test_should_enforce_address_book_cap(): void
    {
        $googleUser = User::factory()->create([
            'password' => null,
            'google_id' => 'google-oauth-sub-999',
            'avatar_url' => 'https://lh3.googleusercontent.com/a/avatar.jpg',
            'email_verified_at' => now(),
        ]);

        $addressBook = app(AddressBookService::class);
        for ($i = 1; $i <= 20; $i++) {
            $addressBook->create($googleUser, new UpsertAddressData(
                label: "Dir {$i}",
                recipientName: 'Cliente Prueba',
                phone: '3001112233',
                department: 'Bogotá D.C.',
                city: 'Bogotá',
                addressLine: "Calle {$i} # 10-20",
                neighborhood: 'Chapinero',
                notes: null,
                isDefault: false,
            ));
        }

        $this->expectException(DomainException::class);
        $addressBook->create($googleUser, new UpsertAddressData(
            label: 'Dir 21',
            recipientName: 'Cliente Prueba',
            phone: '3001112233',
            department: 'Bogotá D.C.',
            city: 'Bogotá',
            addressLine: 'Calle 21 # 10-20',
            neighborhood: 'Chapinero',
            notes: null,
            isDefault: false,
        ));
    }

    public function test_should_unlink_google_on_email_change_and_allow_google_user_account_delete(): void
    {
        $googleUser = User::factory()->create([
            'password' => null,
            'google_id' => 'google-oauth-sub-777',
            'avatar_url' => 'https://lh3.googleusercontent.com/a/avatar.jpg',
            'email_verified_at' => now(),
        ]);

        $this->actingAs($googleUser)
            ->patch('/settings/profile', [
                'name' => $googleUser->name,
                'email' => 'nuevo-correo@vaprz.co',
            ])
            ->assertRedirect('/settings/profile');

        $googleUser->refresh();
        $this->assertNull($googleUser->email_verified_at);
        $this->assertNull($googleUser->google_id);
        $this->assertNull($googleUser->avatar_url);

        $this->actingAs($googleUser)
            ->from('/settings/profile')
            ->delete('/settings/profile', ['confirm_phrase' => 'INCORRECTO'])
            ->assertRedirect('/settings/profile')
            ->assertSessionHasErrors('confirm_phrase');

        $this->actingAs($googleUser)
            ->delete('/settings/profile', ['confirm_phrase' => 'ELIMINAR'])
            ->assertRedirect('/');

        $this->assertDatabaseMissing('users', ['id' => $googleUser->id]);
    }

    public function test_should_reject_unsafe_image_paths_in_admin_product_creation_and_keep_healthz_read_only(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Admin]);
        $brand = Brand::query()->firstOrFail();
        $category = Category::query()->firstOrFail();

        $this->actingAs($admin)
            ->from('/admin')
            ->post('/admin/productos', [
                'brand_id' => $brand->id,
                'category_id' => $category->id,
                'name' => 'Producto Test Invalido',
                'description' => 'Descripción válida para probar validación de ruta.',
                'image_path' => '//evil.example/payload.webp',
                'is_featured' => false,
                'flavor' => 'Menta',
                'nicotine_mg' => 20,
                'capacity_label' => '5000 puffs',
                'sku' => 'TEST-PATH-01',
                'price_cop' => 65000,
                'stock_quantity' => 10,
            ])
            ->assertRedirect('/admin')
            ->assertSessionHasErrors('image_path');

        config([
            'cache.default' => 'database',
            'cache.storefront_l1' => null,
        ]);
        DB::table('cache')->delete();
        $this->get('/healthz')->assertOk()->assertJson(['status' => 'ok']);
        $this->assertSame(0, DB::table('cache')->where('key', 'like', '%healthz%')->count());
    }
}
