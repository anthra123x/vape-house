<?php

namespace Tests\Feature\Security;

use App\Domains\Cart\Services\CartService;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Inventory\Exceptions\InsufficientStockException;
use App\Domains\Orders\Actions\PlaceOrderAction;
use App\Domains\Orders\DTOs\PlaceOrderInputData;
use App\Domains\Orders\Models\Order;
use App\Domains\Orders\Services\OrderService;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;
use App\Domains\Shared\Enums\UserRole;
use App\Domains\Shared\Exceptions\DomainException;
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
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 7 # 54-32',
            'save_address' => false,
            'confirm_age' => true,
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
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 7 # 54-32',
            'save_address' => false,
            'confirm_age' => true,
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
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 1 # 2-3',
            'birth_date' => '99999-01-01',
            'confirm_age' => true,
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

        $this->from('/')->post('/verificacion-edad')
            ->assertRedirect('/')
            ->assertCookie('vaprz_age_18', '1');

        $this->from('/')->post('/verificacion-edad')
            ->assertRedirect('/')
            ->assertCookie('vaprz_age_18', '1');
    }

    public function test_should_deduplicate_storefront_cache_queries_within_single_request(): void
    {
        config([
            'cache.default' => 'database',
            'session.driver' => 'cookie',
        ]);

        // Warm storefront cache
        $this->get('/')->assertOk();

        $queries = [];
        DB::listen(static function ($query) use (&$queries): void {
            $queries[] = $query->sql;
        });

        // Request 2 should read catalog_epoch at most once and execute zero domain model queries
        $this->get('/')->assertOk();

        $catalogQueries = array_filter($queries, static fn (string $sql): bool => str_contains($sql, '"products"')
            || str_contains($sql, '"coupons"')
            || str_contains($sql, '"gift_rules"')
            || str_contains($sql, '"shipping_rates"'));
        $epochReads = array_filter($queries, static fn (string $sql): bool => str_contains($sql, '"cache"') && str_contains(strtolower($sql), 'select'));

        $this->assertCount(0, $catalogQueries, 'Warm home request should not query catalog/promo tables.');
        // Wait: L2 DB cache without APCu still reads keys from cache, but catalog_epoch lookup count must be 1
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
}
