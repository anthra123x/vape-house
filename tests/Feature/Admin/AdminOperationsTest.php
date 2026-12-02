<?php

namespace Tests\Feature\Admin;

use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Orders\Models\Order;
use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shipping\Models\ShippingRate;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminOperationsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_should_forbid_customer_from_accessing_admin_panel(): void
    {
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();

        $this->actingAs($customer)
            ->get('/admin')
            ->assertForbidden();
    }

    public function test_should_allow_admin_to_manage_company_shipping_rates_and_restock_cancelled_order(): void
    {
        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $rate = ShippingRate::query()->firstOrFail();

        $this->actingAs($admin);

        // Create new carrier shipping rate
        $this->post('/admin/envios', [
            'carrier_name' => 'Envía Express',
            'zone_name' => 'Eje Cafetero',
            'department' => 'Risaralda',
            'city' => 'Pereira',
            'base_rate_cop' => 13500,
            'free_shipping_threshold_cop' => 210000,
            'estimated_days_min' => 1,
            'estimated_days_max' => 2,
            'is_active' => true,
            'notes' => 'Tarifa convenio',
        ])->assertRedirect();

        $this->assertDatabaseHas('shipping_rates', [
            'carrier_name' => 'Envía Express',
            'base_rate_cop' => 13500,
        ]);

        // Place an order as customer then cancel it as admin -> stock must be restored!
        $beforeStock = $variant->stock_quantity;
        $this->actingAs($customer);
        $this->post('/carrito/agregar', ['variant_id' => $variant->id, 'quantity' => 3]);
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

        $this->assertSame($beforeStock - 3, $variant->refresh()->stock_quantity);

        $order = Order::query()->firstOrFail();
        $this->actingAs($admin)
            ->patch("/admin/ordenes/{$order->id}/estado", [
                'status' => OrderStatus::Cancelled->value,
                'tracking_code' => '',
            ])
            ->assertRedirect();

        $this->assertSame(OrderStatus::Cancelled, $order->refresh()->status);
        $this->assertSame($beforeStock, $variant->refresh()->stock_quantity);
    }
}
