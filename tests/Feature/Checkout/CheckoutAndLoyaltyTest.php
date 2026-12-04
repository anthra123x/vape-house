<?php

namespace Tests\Feature\Checkout;

use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Orders\Models\Order;
use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;
use App\Domains\Shipping\Models\ShippingRate;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CheckoutAndLoyaltyTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_should_reject_underage_user_at_checkout(): void
    {
        $minor = User::factory()->create([
            'age_verified_at' => null,
            'birth_date' => null,
        ]);
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $shipping = ShippingRate::query()->firstOrFail();

        $this->actingAs($minor);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1]);

        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $shipping->id,
            'payment_method' => PaymentMethod::WompiPse->value,
            'recipient_name' => 'Joven Prueba',
            'phone' => '3001112233',
            'document_type' => 'CC',
            'document_id' => '1000111222',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Calle 10 # 5-20',
            'birth_date' => now()->subYears(16)->toDateString(),
            'confirm_age' => true,
            'accept_legal' => true,
        ])->assertSessionHasErrors('birth_date');

        $this->assertDatabaseCount('orders', 0);
    }

    public function test_should_place_order_atomically_apply_coupon_unlock_gift_deduct_stock_and_be_idempotent(): void
    {
        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $oxva = ProductVariant::query()->where('sku', 'OXVA-PRO-BLK')->firstOrFail(); // 165.000 COP
        $giftVariant = ProductVariant::query()->where('sku', 'OXVA-POD-08')->firstOrFail(); // gift tier >= 150k
        $bogotaShipping = ShippingRate::query()
            ->where('carrier_name', 'Mensajería Express Bogotá')
            ->firstOrFail();

        $initialOxvaStock = $oxva->stock_quantity;
        $initialGiftStock = $giftVariant->stock_quantity;

        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $oxva->id, 'quantity' => 1]);
        $this->post('/carrito/cupon', ['code' => 'BOGOTA15']); // 15% of 165.000 = 24.750 -> afterDiscount = 140.250

        // Add 1 bottle of Nasty Salts (58.000) so afterDiscount = 198.250 (>= 150.000 gift & >= 180.000 free Bogota shipping!)
        $salt = ProductVariant::query()->where('sku', 'NST-MNG-35')->firstOrFail();
        $this->post('/carrito/agregar', ['variant_id' => $salt->id, 'quantity' => 1]);

        $idempotencyKey = (string) Str::uuid();
        $payload = [
            'idempotency_key' => $idempotencyKey,
            'shipping_rate_id' => $bogotaShipping->id,
            'payment_method' => PaymentMethod::WompiPse->value,
            'recipient_name' => 'Mateo Rojas',
            'phone' => '3205550199',
            'document_type' => 'CC',
            'document_id' => '1020304050',
            'department' => 'Bogotá D.C.',
            'city' => 'Bogotá',
            'address_line' => 'Cra 7 # 54-32 Apto 402',
            'points_to_redeem' => 100, // 100 * 50 = 5.000 COP discount
            'save_address' => false,
            'confirm_age' => true,
            'accept_legal' => true,
        ];

        $this->post('/checkout', $payload)->assertRedirect();
        // Second call with identical idempotency key must NOT create a duplicate order
        $this->post('/checkout', $payload)->assertRedirect();

        $this->assertDatabaseCount('orders', 1);

        /** @var Order $order */
        $order = Order::query()->with('items')->firstOrFail();

        // Subtotal = 165.000 + 58.000 = 223.000; 15% coupon = 33.450; afterDiscount = 189.550 (>= 180.000 -> shipping 0!)
        // Points discount = 5.000; total = 184.550
        $this->assertSame(223000, $order->subtotal_cop);
        $this->assertSame(33450, $order->discount_cop);
        $this->assertSame(0, $order->shipping_cop);
        $this->assertSame(5000, $order->points_discount_cop);
        $this->assertSame(184550, $order->total_cop);

        // Unlocked free gift attached
        $this->assertTrue($order->items->contains(fn ($i) => $i->is_gift && $i->sku === 'OXVA-POD-08' && $i->line_total_cop === 0));

        // Stock deducted for both product and unlocked gift
        $this->assertSame($initialOxvaStock - 1, $oxva->refresh()->stock_quantity);
        $this->assertSame($initialGiftStock - 1, $giftVariant->refresh()->stock_quantity);

        // Points deducted on redemption (180 - 100 = 80)
        $this->assertSame(80, $customer->refresh()->loyalty_points);

        // Simulate signed payment webhook confirmation
        $webhookBody = json_encode([
            'order_number' => $order->order_number,
            'status' => 'approved',
        ], JSON_THROW_ON_ERROR);
        $signature = hash_hmac('sha256', $webhookBody, 'vaprz-colombia-dev-secret');

        $this->postJson('/webhooks/pagos', [
            'order_number' => $order->order_number,
            'status' => 'approved',
        ], ['X-Payment-Signature' => $signature])
            ->assertOk()
            ->assertJson(['acknowledged' => true]);

        $order->refresh();
        $this->assertSame(PaymentStatus::Approved, $order->payment_status);
        $this->assertSame(OrderStatus::Paid, $order->status);

        // Earned points awarded after payment confirmation (80 + 184 = 264)
        $this->assertSame(80 + $order->points_earned, $customer->refresh()->loyalty_points);
    }

    public function test_should_rollback_atomic_checkout_when_stock_is_insufficient_without_spending_points(): void
    {
        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $variant = ProductVariant::query()->where('sku', 'OXVA-PRO-BLK')->firstOrFail();
        $shipping = ShippingRate::query()->firstOrFail();

        $initialPoints = $customer->loyalty_points;

        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 1])->assertRedirect();

        // Simulate concurrent stock exhaustion right before order placement
        $variant->update(['stock_quantity' => 0]);

        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $shipping->id,
            'payment_method' => PaymentMethod::Contraentrega->value,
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
        ])->assertSessionHasErrors();

        $this->assertDatabaseCount('orders', 0);
        $this->assertSame($initialPoints, $customer->refresh()->loyalty_points);
        $this->assertSame(0, $variant->refresh()->stock_quantity);
    }

    public function test_should_restock_once_on_cancellation_and_reject_reactivation_after_restock(): void
    {
        /** @var User $customer */
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        /** @var User $admin */
        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();
        $variant = ProductVariant::query()->where('sku', 'OXVA-PRO-BLK')->firstOrFail();
        $shipping = ShippingRate::query()->firstOrFail();

        $initialStock = $variant->stock_quantity;

        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 2])->assertRedirect();

        $this->post('/checkout', [
            'idempotency_key' => (string) Str::uuid(),
            'shipping_rate_id' => $shipping->id,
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

        /** @var Order $order */
        $order = Order::query()->firstOrFail();
        $this->assertSame($initialStock - 2, $variant->refresh()->stock_quantity);

        // Cancel order as admin: stock must return once
        $this->actingAs($admin)
            ->patch("/admin/ordenes/{$order->id}/estado", ['status' => OrderStatus::Cancelled->value])
            ->assertRedirect();
        $this->assertSame($initialStock, $variant->refresh()->stock_quantity);

        // Repeated cancellation must be idempotent without double-restocking
        $this->actingAs($admin)
            ->patch("/admin/ordenes/{$order->id}/estado", ['status' => OrderStatus::Cancelled->value])
            ->assertRedirect();
        $this->assertSame($initialStock, $variant->refresh()->stock_quantity);

        // Reactivating a restocked cancelled order must be rejected
        $this->actingAs($admin)
            ->patch("/admin/ordenes/{$order->id}/estado", ['status' => OrderStatus::Paid->value])
            ->assertSessionHasErrors('status');
    }
}
