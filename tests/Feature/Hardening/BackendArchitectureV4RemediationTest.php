<?php

namespace Tests\Feature\Hardening;

use App\Domains\Cart\Models\Cart;
use App\Domains\Cart\Services\CartService;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Identity\DTOs\UpsertAddressData;
use App\Domains\Identity\Services\AddressBookService;
use App\Domains\Inventory\Exceptions\InsufficientStockException;
use App\Domains\Orders\Actions\PlaceOrderAction;
use App\Domains\Orders\DTOs\PlaceOrderInputData;
use App\Domains\Orders\Models\Order;
use App\Domains\Orders\Services\OrderLifecycleService;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Domains\Promotions\Models\Coupon;
use App\Domains\Promotions\Models\CouponRedemption;
use App\Domains\Promotions\Models\LoyaltyTransaction;
use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;
use App\Domains\Shared\Support\StorefrontCache;
use App\Domains\Shipping\Models\ShippingRate;
use App\Domains\Shipping\Services\ShippingRateService;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BackendArchitectureV4RemediationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_should_isolate_carts_across_sequential_registrations_and_clear_cart_cookie_on_logout(): void
    {
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();

        // 1. Anonymous guest adds product to cart -> creates guest cart with cookie token.
        $this->post('/carrito/agregar', [
            'variant_id' => $variant->id,
            'quantity' => 2,
        ])->assertRedirect();

        $guestCart = Cart::query()->whereNull('user_id')->firstOrFail();
        $cartToken = $guestCart->session_token;

        // 2. User A registers in the same browser -> adopts guest cart and regenerates session ID.
        $initialSessionId = session()->getId();
        $this->withCookie(CartService::COOKIE_NAME, $cartToken)
            ->post('/register', [
                'name' => 'Usuario A',
                'email' => 'usuario-a@vaprz.co',
                'birth_date' => '1994-03-10',
                'accept_privacy' => true,
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
            ])
            ->assertRedirect(route('dashboard', absolute: false));

        $this->assertNotSame($initialSessionId, session()->getId());

        $userA = User::query()->where('email', 'usuario-a@vaprz.co')->firstOrFail();
        $this->assertSame($userA->id, $guestCart->refresh()->user_id);

        // 3. User A logs out -> response expires cart cookie so shared browser doesn't leak token.
        $logoutResponse = $this->post('/logout');
        $logoutResponse->assertRedirect('/');
        $logoutResponse->assertCookieExpired(CartService::COOKIE_NAME);

        // 4. Even if browser replays User A's stale cookie anonymously, cart must appear empty.
        $anonContext = $this->withCookie(CartService::COOKIE_NAME, $cartToken)
            ->getJson('/storefront/context');
        $anonContext->assertOk()->assertJsonPath('cart.itemsCount', 0);

        // 5. User B registers on the same browser replaying User A's cookie -> B gets empty cart & cannot mutate A's cart.
        $this->withCookie(CartService::COOKIE_NAME, $cartToken)
            ->post('/register', [
                'name' => 'Usuario B',
                'email' => 'usuario-b@vaprz.co',
                'birth_date' => '1993-07-22',
                'accept_privacy' => true,
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
            ])
            ->assertRedirect(route('dashboard', absolute: false));

        $userACartItem = $guestCart->items()->firstOrFail();

        $this->withCookie(CartService::COOKIE_NAME, $cartToken)
            ->getJson('/storefront/context')
            ->assertOk()
            ->assertJsonPath('cart.itemsCount', 0);

        $this->withCookie(CartService::COOKIE_NAME, $cartToken)
            ->patch("/carrito/items/{$userACartItem->id}", ['quantity' => 5])
            ->assertForbidden();

        $this->assertSame(2, $userACartItem->refresh()->quantity);

        // User B can create their own completely independent cart without overwriting A's cart.
        $this->withCookie(CartService::COOKIE_NAME, $cartToken)
            ->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1])
            ->assertRedirect();

        $userB = User::query()->where('email', 'usuario-b@vaprz.co')->firstOrFail();
        $this->assertDatabaseHas('carts', ['user_id' => $userB->id]);
        $this->assertDatabaseHas('carts', ['id' => $guestCart->id, 'user_id' => $userA->id]);
        $this->assertNotSame($guestCart->id, Cart::query()->where('user_id', $userB->id)->value('id'));
    }

    public function test_should_reject_cross_zone_shipping_rates_and_avoid_unrelated_zone_fallbacks(): void
    {
        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $bogotaRate = ShippingRate::query()->where('department', 'Bogotá D.C.')->firstOrFail();

        $pereiraOnlyRate = ShippingRate::create([
            'carrier_name' => 'Local Pereira Express',
            'zone_name' => 'Pereira Urbano',
            'department' => 'Risaralda',
            'city' => 'Pereira',
            'base_rate_cop' => 8000,
            'free_shipping_threshold_cop' => null,
            'estimated_days_min' => 1,
            'estimated_days_max' => 1,
            'is_active' => true,
        ]);

        /** @var ShippingRateService $shippingService */
        $shippingService = app(ShippingRateService::class);
        $medellinQuotes = $shippingService->quoteAvailableRates(100000, false, 'Antioquia', 'Medellín');
        $this->assertFalse($medellinQuotes->contains('rateId', $bogotaRate->id));
        $this->assertFalse($medellinQuotes->contains('rateId', $pereiraOnlyRate->id));

        // Attempt to select Bogotá rate while shipping to Cali/Valle del Cauca -> rejected with 422 validation error.
        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1]);
        $this->from('/checkout')->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $bogotaRate->id,
            'payment_method' => PaymentMethod::Contraentrega->value,
            'recipient_name' => 'Cliente Cali',
            'phone' => '3105559988',
            'document_type' => 'CC',
            'document_id' => '1099887755',
            'department' => 'Valle del Cauca',
            'city' => 'Cali',
            'address_line' => 'Av 6N # 24-10',
            'save_address' => false,
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertSessionHasErrors('shipping_rate_id');

        // Selecting Pereira city rate from Dosquebradas in the same department -> rejected.
        $this->from('/checkout')->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $pereiraOnlyRate->id,
            'payment_method' => PaymentMethod::Contraentrega->value,
            'recipient_name' => 'Cliente Dosquebradas',
            'phone' => '3105559988',
            'document_type' => 'CC',
            'document_id' => '1099887755',
            'department' => 'Risaralda',
            'city' => 'Dosquebradas',
            'address_line' => 'Cra 16 # 30-10',
            'save_address' => false,
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertSessionHasErrors('shipping_rate_id');

        // Disable all national rates -> quoteAvailableRates must NOT fall back to Bogotá Express for Amazonas/Leticia.
        ShippingRate::query()->whereNull('department')->update(['is_active' => false]);
        StorefrontCache::invalidate('shipping');
        StorefrontCache::flushMemory();

        $amazonasQuotes = $shippingService->quoteAvailableRates(100000, false, 'Amazonas', 'Leticia');
        $this->assertCount(0, $amazonasQuotes);
    }

    public function test_should_disable_online_payment_methods_in_production_even_when_webhook_secret_is_strong(): void
    {
        $originalEnv = app()['env'];
        app()['env'] = 'production';
        config(['services.payments.webhook_secret' => 'production-grade-hmac-secret-32chars!!']);

        try {
            /** @var PaymentGatewayInterface $gateway */
            $gateway = app(PaymentGatewayInterface::class);
            $this->assertTrue($gateway->canVerifyWebhook());
            $this->assertFalse($gateway->isProductionReady());
            $this->assertFalse($gateway->canInitiateMethod(PaymentMethod::WompiPse));
            $this->assertFalse($gateway->canInitiateMethod(PaymentMethod::NequiDaviplata));
            $this->assertFalse($gateway->canInitiateMethod(PaymentMethod::MercadoPago));
            $this->assertTrue($gateway->canInitiateMethod(PaymentMethod::Contraentrega));

            /** @var User $customer */
            $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
            $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
            $bogotaRate = ShippingRate::query()->where('department', 'Bogotá D.C.')->firstOrFail();

            $cartReq = Request::create('/carrito/agregar', 'POST');
            $cartReq->setUserResolver(static fn () => $customer);
            app(CartService::class)->addItem($cartReq, $variant->id, 1);

            $this->actingAs($customer);
            $this->withSession(['_token' => 'prod-csrf-token']);

            $this->get('/checkout')
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->where('defaultPaymentMethod', PaymentMethod::Contraentrega->value)
                );

            $this->from('/checkout')->post('/checkout', [
                '_token' => 'prod-csrf-token',
                'idempotency_key' => (string) Str::uuid(),
                'shipping_rate_id' => $bogotaRate->id,
                'payment_method' => PaymentMethod::WompiPse->value,
                'recipient_name' => 'Cliente Prod',
                'phone' => '3205550199',
                'document_type' => 'CC',
                'document_id' => '1020304050',
                'department' => 'Bogotá D.C.',
                'city' => 'Bogotá',
                'address_line' => 'Cra 7 # 54-32',
                'save_address' => false,
                'confirm_age' => true,
                'accept_legal' => true,
            ])->assertSessionHasErrors('payment_method');

            $this->assertDatabaseCount('orders', 0);
        } finally {
            app()['env'] = $originalEnv;
        }
    }

    public function test_should_enforce_strict_forward_order_state_machine_and_compensate_all_ledgers_on_cancellation(): void
    {
        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        /** @var User $admin */
        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();
        $oxva = ProductVariant::query()->where('sku', 'OXVA-PRO-BLK')->firstOrFail();
        $salt = ProductVariant::query()->where('sku', 'NST-MNG-35')->firstOrFail();
        $giftVariant = ProductVariant::query()->where('sku', 'OXVA-POD-08')->firstOrFail();
        $bogotaRate = ShippingRate::query()->where('department', 'Bogotá D.C.')->firstOrFail();
        $coupon = Coupon::query()->where('code', 'BOGOTA15')->firstOrFail();

        $initialPoints = $customer->loyalty_points;
        $initialLifetime = $customer->lifetime_spent_cop;
        $initialOxvaStock = $oxva->stock_quantity;
        $initialGiftStock = $giftVariant->stock_quantity;

        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $oxva->id, 'quantity' => 1]);
        $this->post('/carrito/agregar', ['variant_id' => $salt->id, 'quantity' => 1]);
        $this->post('/carrito/cupon', ['code' => 'BOGOTA15'])->assertSessionHasNoErrors();

        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $bogotaRate->id,
            'payment_method' => PaymentMethod::WompiPse->value,
            'recipient_name' => 'Mateo Rojas',
            'phone' => '3205550199',
            'document_type' => 'CC',
            'document_id' => '1020304050',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 7 # 54-32 Apto 402',
            'points_to_redeem' => 100,
            'save_address' => false,
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertRedirect();

        /** @var Order $order */
        $order = Order::query()->firstOrFail();
        $this->assertSame(1, $coupon->refresh()->uses_count);
        $this->assertDatabaseHas('coupon_redemptions', ['order_id' => $order->id, 'coupon_id' => $coupon->id]);

        // Confirm payment via webhook -> moves Paid, credits points + lifetime_spent_cop.
        $payload = json_encode([
            'order_number' => $order->order_number,
            'status' => 'approved',
            'amount_cop' => $order->total_cop,
            'currency' => 'COP',
            'event_id' => 'evt-approved-1',
        ], JSON_THROW_ON_ERROR);
        $sig = hash_hmac('sha256', $payload, 'vaprz-colombia-dev-secret');

        $this->call('POST', '/webhooks/pagos', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_PAYMENT_SIGNATURE' => $sig,
        ], $payload)->assertOk();

        $customer->refresh();
        $this->assertSame($initialPoints - 100 + $order->points_earned, $customer->loyalty_points);
        $this->assertSame($initialLifetime + $order->total_cop, $customer->lifetime_spent_cop);

        // Backward status move Paid -> PendingPayment must be rejected.
        $this->actingAs($admin)
            ->patch("/admin/ordenes/{$order->id}/estado", ['status' => OrderStatus::PendingPayment->value])
            ->assertSessionHasErrors('status');

        // Forward move Paid -> Preparing is allowed, backward Preparing -> Paid is rejected.
        $this->actingAs($admin)
            ->patch("/admin/ordenes/{$order->id}/estado", ['status' => OrderStatus::Preparing->value])
            ->assertSessionHasNoErrors();
        $this->actingAs($admin)
            ->patch("/admin/ordenes/{$order->id}/estado", ['status' => OrderStatus::Paid->value])
            ->assertSessionHasErrors('status');

        // Cancel paid order -> must compensate stock, gift stock, coupon uses/redemption, redeemed/earned points, lifetime_spent, payment_status.
        $this->actingAs($admin)
            ->patch("/admin/ordenes/{$order->id}/estado", ['status' => OrderStatus::Cancelled->value])
            ->assertSessionHasNoErrors();

        $order->refresh();
        $customer->refresh();
        $this->assertSame(OrderStatus::Cancelled, $order->status);
        $this->assertSame(PaymentStatus::Refunded, $order->payment_status);
        $this->assertNotNull($order->cancelled_at);
        $this->assertSame($initialOxvaStock, $oxva->refresh()->stock_quantity);
        $this->assertSame($initialGiftStock, $giftVariant->refresh()->stock_quantity);
        $this->assertSame(0, $coupon->refresh()->uses_count);
        $this->assertSame(0, CouponRedemption::query()->where('order_id', $order->id)->count());
        $this->assertSame($initialPoints, $customer->loyalty_points);
        $this->assertSame($initialLifetime, $customer->lifetime_spent_cop);
        $this->assertSame(4, LoyaltyTransaction::query()->where('order_id', $order->id)->count());

        // Delivered order must be terminal (cannot move back to shipped or cancelled).
        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $oxva->id, 'quantity' => 1]);
        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $bogotaRate->id,
            'payment_method' => PaymentMethod::Contraentrega->value,
            'recipient_name' => 'Mateo Entrega',
            'phone' => '3205550199',
            'document_type' => 'CC',
            'document_id' => '1020304050',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 7 # 54-32 Apto 402',
            'save_address' => false,
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertRedirect();

        /** @var Order $deliveredOrder */
        $deliveredOrder = Order::query()->latest('id')->firstOrFail();
        $this->actingAs($admin)
            ->patch("/admin/ordenes/{$deliveredOrder->id}/estado", ['status' => OrderStatus::Delivered->value])
            ->assertSessionHasNoErrors();
        $this->actingAs($admin)
            ->patch("/admin/ordenes/{$deliveredOrder->id}/estado", ['status' => OrderStatus::Cancelled->value])
            ->assertSessionHasErrors('status');
        $this->actingAs($admin)
            ->patch("/admin/ordenes/{$deliveredOrder->id}/estado", ['status' => OrderStatus::Shipped->value])
            ->assertSessionHasErrors('status');
    }

    public function test_should_not_fail_checkout_when_save_address_hits_twenty_address_limit(): void
    {
        $user = User::factory()->create(['age_verified_at' => now()]);
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $bogotaRate = ShippingRate::query()->where('department', 'Bogotá D.C.')->firstOrFail();
        $addressBook = app(AddressBookService::class);

        for ($i = 1; $i <= 20; $i++) {
            $addressBook->create($user, new UpsertAddressData(
                label: "Dir {$i}",
                recipientName: 'Cliente Cap',
                phone: '3001112233',
                department: 'Bogotá D.C.',
                city: 'Bogotá',
                addressLine: "Calle {$i} # 10-20",
                neighborhood: 'Chapinero',
                notes: null,
                isDefault: false,
            ));
        }

        $this->actingAs($user);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1]);

        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $bogotaRate->id,
            'payment_method' => PaymentMethod::Contraentrega->value,
            'recipient_name' => 'Cliente Cap',
            'phone' => '3001112233',
            'document_type' => 'CC',
            'document_id' => '1020304099',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Calle 99 # 11-22 Apto 501',
            'save_address' => true,
            'address_label' => 'Extra 21',
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertRedirect();

        $this->assertDatabaseCount('orders', 1);
        $this->assertSame(20, $user->addresses()->count());
        $this->assertSame(0, Cart::query()->where('user_id', $user->id)->first()?->items()->count() ?? 0);
    }

    public function test_should_keep_storefront_cache_untouched_when_order_transaction_rolls_back(): void
    {
        config([
            'cache.default' => 'database',
            'cache.storefront_l1' => null,
        ]);
        StorefrontCache::flushMemory();

        $user = User::factory()->create(['age_verified_at' => now()]);
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $bogotaRate = ShippingRate::query()->where('department', 'Bogotá D.C.')->firstOrFail();

        $req = Request::create('/checkout', 'POST');
        $req->setUserResolver(static fn () => $user);
        app(CartService::class)->addItem($req, $variant->id, 1);

        // Exhaust stock after item was added so lockAndDeduct throws inside transaction
        $variant->update(['stock_quantity' => 0]);

        $catalogEpochBefore = StorefrontCache::epoch('catalog');
        $promoEpochBefore = StorefrontCache::epoch('promotions');

        try {
            app(PlaceOrderAction::class)->execute($req, $user, new PlaceOrderInputData(
                idempotencyKey: (string) Str::uuid(),
                shippingRateId: $bogotaRate->id,
                paymentMethod: PaymentMethod::Contraentrega,
                recipientName: 'Cliente Rollback',
                phone: '3001112233',
                department: 'Bogotá D.C.',
                city: 'Bogotá',
                addressLine: 'Calle 10 # 1-1',
                neighborhood: null,
                notes: null,
                birthDate: null,
                pointsToRedeem: 0,
                saveAddress: false,
                addressLabel: null,
                documentType: 'CC',
                documentId: '1020304050',
            ));
            $this->fail('Expected InsufficientStockException.');
        } catch (InsufficientStockException) {
            // expected rollback
        }

        StorefrontCache::flushMemory();
        $this->assertSame($catalogEpochBefore, StorefrontCache::epoch('catalog'));
        $this->assertSame($promoEpochBefore, StorefrontCache::epoch('promotions'));
    }

    public function test_should_anonymize_pii_on_account_deletion_when_orders_exist_and_keep_accounting_records(): void
    {
        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $bogotaRate = ShippingRate::query()->where('department', 'Bogotá D.C.')->firstOrFail();

        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1]);
        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $bogotaRate->id,
            'payment_method' => PaymentMethod::Contraentrega->value,
            'recipient_name' => 'Mateo Rojas',
            'phone' => '3205550199',
            'document_type' => 'CC',
            'document_id' => '1020304050',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 7 # 54-32 Apto 402',
            'save_address' => false,
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertRedirect();

        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1]);

        // Wrong password must fail BEFORE logging user out.
        $this->from('/settings/profile')
            ->delete('/settings/profile', ['password' => 'wrong-password'])
            ->assertRedirect('/settings/profile')
            ->assertSessionHasErrors('password');
        $this->assertAuthenticatedAs($customer);

        // Valid deletion anonymizes PII, deletes addresses & carts, preserves historical order, blocks old email login.
        $this->delete('/settings/profile', ['password' => 'password'])
            ->assertRedirect('/');

        $this->assertGuest();
        $customer->refresh();
        $this->assertNotNull($customer->anonymized_at);
        $this->assertStringEndsWith('@anon.vaprz.invalid', $customer->email);
        $this->assertNull($customer->phone);
        $this->assertNull($customer->document_id);
        $this->assertNull($customer->password);
        $this->assertSame(0, $customer->addresses()->count());
        $this->assertSame(0, Cart::query()->where('user_id', $customer->id)->count());
        $this->assertDatabaseCount('orders', 1);

        $this->post('/login', ['email' => 'cliente@vaprz.co', 'password' => 'password']);
        $this->assertGuest();
    }

    public function test_should_expire_stale_pending_payment_orders_and_restore_inventory_coupon_and_points(): void
    {
        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $oxva = ProductVariant::query()->where('sku', 'OXVA-PRO-BLK')->firstOrFail();
        $bogotaRate = ShippingRate::query()->where('department', 'Bogotá D.C.')->firstOrFail();
        $coupon = Coupon::query()->where('code', 'BOGOTA15')->firstOrFail();

        $initialStock = $oxva->stock_quantity;
        $initialPoints = $customer->loyalty_points;

        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $oxva->id, 'quantity' => 1]);
        $this->post('/carrito/cupon', ['code' => 'BOGOTA15']);
        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $bogotaRate->id,
            'payment_method' => PaymentMethod::WompiPse->value,
            'recipient_name' => 'Mateo Timeout',
            'phone' => '3205550199',
            'document_type' => 'CC',
            'document_id' => '1020304050',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 7 # 54-32',
            'points_to_redeem' => 50,
            'save_address' => false,
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertRedirect();

        /** @var Order $staleOrder */
        $staleOrder = Order::query()->firstOrFail();
        $staleOrder->forceFill(['created_at' => now()->subMinutes(65)])->save();

        // Place second fresh pending order (15 mins old -> must NOT expire).
        $this->post('/carrito/agregar', ['variant_id' => $oxva->id, 'quantity' => 1]);
        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $bogotaRate->id,
            'payment_method' => PaymentMethod::NequiDaviplata->value,
            'recipient_name' => 'Mateo Fresh',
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

        /** @var Order $freshOrder */
        $freshOrder = Order::query()->latest('id')->firstOrFail();
        $freshOrder->forceFill(['created_at' => now()->subMinutes(15)])->save();

        $this->artisan('orders:expire-pending')->assertExitCode(0);

        $staleOrder->refresh();
        $freshOrder->refresh();
        $this->assertSame(OrderStatus::Cancelled, $staleOrder->status);
        $this->assertSame(PaymentStatus::Rejected, $staleOrder->payment_status);
        $this->assertSame(OrderStatus::PendingPayment, $freshOrder->status);
        $this->assertSame($initialStock - 1, $oxva->refresh()->stock_quantity);
        $this->assertSame($initialPoints, $customer->refresh()->loyalty_points);
        $this->assertSame(0, $coupon->refresh()->uses_count);

        // Cooldown-guarded sweep runs at most once per 300s window.
        Cache::forget('orders:expire_sweep_cooldown');
        $freshOrder->forceFill(['created_at' => now()->subMinutes(65)])->save();
        /** @var OrderLifecycleService $lifecycle */
        $lifecycle = app(OrderLifecycleService::class);
        $this->assertSame(1, $lifecycle->expirePendingOrdersIfDue(300));
        $this->assertSame(OrderStatus::Cancelled, $freshOrder->refresh()->status);
        $this->assertSame(0, $lifecycle->expirePendingOrdersIfDue(300));
    }

    public function test_should_cancel_and_restock_on_declined_or_voided_webhook_and_reject_amount_or_currency_mismatch(): void
    {
        config(['services.payments.webhook_secret' => 'prod-strong-webhook-secret-audit-1234']);

        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $bogotaRate = ShippingRate::query()->where('department', 'Bogotá D.C.')->firstOrFail();
        $initialStock = $variant->stock_quantity;

        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 2]);
        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $bogotaRate->id,
            'payment_method' => PaymentMethod::WompiPse->value,
            'recipient_name' => 'Mateo Webhook',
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

        /** @var Order $order */
        $order = Order::query()->firstOrFail();

        $sendWebhook = function (array $data) {
            $body = json_encode($data, JSON_THROW_ON_ERROR);
            $sig = hash_hmac('sha256', $body, 'prod-strong-webhook-secret-audit-1234');

            return $this->call('POST', '/webhooks/pagos', [], [], [], [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_X_PAYMENT_SIGNATURE' => $sig,
            ], $body);
        };

        // Wrong amount or currency must return 422 and NOT touch order.
        $sendWebhook([
            'order_number' => $order->order_number,
            'status' => 'approved',
            'amount_cop' => $order->total_cop - 1000,
            'currency' => 'COP',
            'event_id' => 'evt-bad-amount',
        ])->assertStatus(422);

        $sendWebhook([
            'order_number' => $order->order_number,
            'status' => 'approved',
            'amount_cop' => $order->total_cop,
            'currency' => 'USD',
            'event_id' => 'evt-bad-currency',
        ])->assertStatus(422);

        $this->assertSame(OrderStatus::PendingPayment, $order->refresh()->status);

        // Declined webhook must cancel + restock and deduplicate by event_id.
        $sendWebhook([
            'order_number' => $order->order_number,
            'status' => 'declined',
            'amount_cop' => $order->total_cop,
            'currency' => 'COP',
            'event_id' => 'evt-declined-1',
        ])->assertOk()->assertJson(['acknowledged' => true]);

        $this->assertSame(OrderStatus::Cancelled, $order->refresh()->status);
        $this->assertSame(PaymentStatus::Rejected, $order->payment_status);
        $this->assertSame($initialStock, $variant->refresh()->stock_quantity);

        $sendWebhook([
            'order_number' => $order->order_number,
            'status' => 'declined',
            'event_id' => 'evt-declined-1',
            'extra_replay_field' => 'ignored',
        ])->assertOk()->assertJson(['acknowledged' => true, 'duplicate' => true]);
    }

    public function test_should_hide_sentry_on_healthz_rate_limit_healthz_and_isolate_nginx_fpm_endpoints(): void
    {
        $nginx = (string) file_get_contents(base_path('docker/nginx.conf.template'));
        $this->assertStringContainsString('location ~ ^/internal/fpm-(?:status|ping)$', $nginx);
        $this->assertStringContainsString('listen 127.0.0.1:9099;', $nginx);

        RateLimiter::clear('healthz'.'ip:127.0.0.1');
        $res = $this->getJson('/healthz');
        $res->assertOk()
            ->assertHeader('X-RateLimit-Limit', '120')
            ->assertJson([
                'status' => 'ok',
                'checks' => [
                    'database' => 'ok',
                    'cache' => 'ok',
                    'queue' => 'ok',
                ],
            ]);
        $this->assertArrayNotHasKey('sentry', $res->json());
        $this->assertArrayNotHasKey('queue_pending', $res->json());
        $this->assertStringContainsString('no-store', strtolower((string) $res->headers->get('Cache-Control')));

        $this->assertInstanceOf(OrderLifecycleService::class, app(OrderLifecycleService::class));
    }
}
