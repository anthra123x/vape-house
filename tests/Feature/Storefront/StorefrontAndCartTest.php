<?php

namespace Tests\Feature\Storefront;

use App\Domains\Cart\Models\Cart;
use App\Domains\Catalog\Models\ProductVariant;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StorefrontAndCartTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_should_render_urban_home_and_catalog_with_seeded_drops(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertSee('Elf Bar BC10000 Black Edition')
            ->assertSee('Elf Bar Pocket 2500');

        $this->get('/catalogo?category=desechables')
            ->assertOk()
            ->assertSee('Lost Mary MT15000 Turbo');

        $this->get('/productos/elf-bar-bc10000-black-edition')
            ->assertOk()
            ->assertSee('Mango Durazno Ice');
    }

    public function test_should_set_age_verification_cookie_and_add_variant_to_cart(): void
    {
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();

        $this->post('/verificacion-edad', [
            'birth_date' => '1995-05-15',
        ])
            ->assertRedirect()
            ->assertCookie('vaprz_age_18', '1');

        $this->post('/carrito/agregar', [
            'variant_id' => $variant->id,
            'quantity' => 2,
        ])->assertRedirect();

        $this->assertDatabaseHas('cart_items', [
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ]);
    }

    public function test_should_reject_account_only_coupon_for_guest_and_accept_for_authenticated_user(): void
    {
        $variant = ProductVariant::query()->where('sku', 'OXVA-PRO-BLK')->firstOrFail(); // 165.000 COP

        $this->post('/carrito/agregar', [
            'variant_id' => $variant->id,
            'quantity' => 1,
        ]);

        $this->post('/carrito/cupon', ['code' => 'BOGOTA15'])
            ->assertSessionHasErrors('coupon_code');

        $user = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $this->actingAs($user);

        // Merge happens on login or cart resolves for auth; re-add for clean user cart check
        $this->post('/carrito/agregar', [
            'variant_id' => $variant->id,
            'quantity' => 1,
        ]);

        $this->post('/carrito/cupon', ['code' => 'BOGOTA15'])
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('carts', [
            'user_id' => $user->id,
        ]);
    }

    public function test_should_merge_guest_cart_when_user_logs_in(): void
    {
        $variant = ProductVariant::query()->where('sku', 'EB10K-MNG-50')->firstOrFail();
        $user = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();

        $this->post('/carrito/agregar', [
            'variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect();

        $guestCart = Cart::query()->whereNull('user_id')->firstOrFail();

        $this->withCookie('vaprz_cart_token', $guestCart->session_token)
            ->post('/login', [
                'email' => $user->email,
                'password' => 'password',
            ])
            ->assertRedirect(route('dashboard', absolute: false));

        $this->assertDatabaseHas('carts', [
            'id' => $guestCart->id,
            'user_id' => $user->id,
        ]);
    }

    public function test_should_share_whatsapp_contact_configuration_across_disabled_and_enabled_states(): void
    {
        config()->set('store.whatsapp.number', '');
        $disabledPage = $this->get('/');
        $disabledPage->assertOk();
        $this->assertFalse($disabledPage->inertiaProps('store.whatsapp.enabled'));
        $this->assertNull($disabledPage->inertiaProps('store.whatsapp.number'));

        config()->set('store.whatsapp.number', '573105551234');
        config()->set('store.whatsapp.display', '+57 310 555 1234');
        $enabledPage = $this->get('/');
        $enabledPage->assertOk();
        $this->assertTrue($enabledPage->inertiaProps('store.whatsapp.enabled'));
        $this->assertSame('573105551234', $enabledPage->inertiaProps('store.whatsapp.number'));
        $this->assertSame('+57 310 555 1234', $enabledPage->inertiaProps('store.whatsapp.display'));
    }
}
