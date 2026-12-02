<?php

namespace Tests\Feature\Auth;

use App\Domains\Cart\Models\Cart;
use App\Domains\Cart\Services\CartService;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Shared\Enums\UserRole;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Auth\Events\Registered;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;
use Tests\TestCase;

class GoogleAuthenticationTest extends TestCase
{
    use RefreshDatabase;

    private function configureGoogleOAuth(): void
    {
        config()->set('services.google', [
            'client_id' => 'test-google-client-id',
            'client_secret' => 'test-google-client-secret',
            'redirect' => 'http://127.0.0.1:8000/auth/google/callback',
        ]);
    }

    public function test_should_fail_gracefully_when_google_oauth_is_not_configured(): void
    {
        config()->set('services.google.client_id', null);
        config()->set('services.google.client_secret', null);

        $response = $this->get(route('auth.google.redirect'));

        $response->assertRedirect(route('login'))
            ->assertSessionHasErrors('google');
    }

    public function test_should_redirect_to_google_when_configured(): void
    {
        $this->configureGoogleOAuth();
        Socialite::fake('google');

        $response = $this->get(route('auth.google.redirect'));

        $response->assertRedirect('https://socialite.fake/google/authorize');
    }

    public function test_should_create_customer_merge_guest_cart_and_dispatch_registered_on_google_callback(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->configureGoogleOAuth();
        Event::fake([Registered::class]);

        $variant = ProductVariant::query()->firstOrFail();

        $this->post('/verificacion-edad')->assertRedirect();
        $this->post('/carrito/agregar', [
            'variant_id' => $variant->id,
            'quantity' => 2,
        ])->assertRedirect();

        $guestCart = Cart::query()->whereNull('user_id')->firstOrFail();

        Socialite::fake('google', SocialiteUser::fake([
            'id' => 'google-uid-1001',
            'name' => 'Camila Rojas',
            'email' => 'Camila.Rojas@gmail.com',
            'avatar' => 'https://lh3.googleusercontent.com/a/avatar.png',
            'email_verified' => true,
        ]));

        $response = $this
            ->withCookie(CartService::COOKIE_NAME, $guestCart->session_token)
            ->get(route('auth.google.callback'));

        $response->assertRedirect(route('dashboard', absolute: false));
        $this->assertAuthenticated();

        $user = User::query()->where('google_id', 'google-uid-1001')->firstOrFail();
        $this->assertSame('camila.rojas@gmail.com', $user->email);
        $this->assertSame(UserRole::Customer, $user->role);
        $this->assertNull($user->password);
        $this->assertNotNull($user->email_verified_at);
        $this->assertNull($user->age_verified_at);

        $userCart = Cart::query()->where('user_id', $user->id)->with('items')->first();
        $this->assertNotNull($userCart);
        $this->assertSame(2, $userCart->items->sum('quantity'));

        Event::assertDispatched(Registered::class, static fn (Registered $event): bool => $event->user->is($user));
    }

    public function test_should_link_existing_account_when_google_email_is_verified(): void
    {
        $this->configureGoogleOAuth();

        $existing = User::factory()->create([
            'email' => 'cliente@vaprz.co',
            'loyalty_points' => 450,
            'google_id' => null,
        ]);
        $originalPassword = $existing->password;

        Socialite::fake('google', SocialiteUser::fake([
            'id' => 'google-uid-2002',
            'name' => 'Cliente Existente',
            'email' => 'CLIENTE@VAPRZ.CO',
            'email_verified' => true,
        ]));

        $response = $this->get(route('auth.google.callback'));

        $response->assertRedirect(route('dashboard', absolute: false));
        $this->assertAuthenticatedAs($existing->fresh());

        $existing->refresh();
        $this->assertSame('google-uid-2002', $existing->google_id);
        $this->assertSame(450, $existing->loyalty_points);
        $this->assertSame($originalPassword, $existing->password);
    }

    public function test_should_reject_unverified_google_email_to_prevent_account_hijacking(): void
    {
        $this->configureGoogleOAuth();

        $victim = User::factory()->create([
            'email' => 'victim@example.com',
            'google_id' => null,
        ]);

        Socialite::fake('google', SocialiteUser::fake([
            'id' => 'google-attacker-999',
            'name' => 'Attacker',
            'email' => 'victim@example.com',
            'email_verified' => false,
        ]));

        $response = $this->get(route('auth.google.callback'));

        $response->assertRedirect(route('login'))
            ->assertSessionHasErrors('google');
        $this->assertGuest();
        $this->assertNull($victim->fresh()->google_id);
    }

    public function test_should_reject_conflicting_google_id_for_already_linked_email(): void
    {
        $this->configureGoogleOAuth();

        User::factory()->create([
            'email' => 'linked@example.com',
            'google_id' => 'google-original-id',
        ]);

        Socialite::fake('google', SocialiteUser::fake([
            'id' => 'google-different-id',
            'name' => 'Other User',
            'email' => 'linked@example.com',
            'email_verified' => true,
        ]));

        $response = $this->get(route('auth.google.callback'));

        $response->assertRedirect(route('login'))
            ->assertSessionHasErrors('google');
        $this->assertGuest();
    }

    public function test_should_handle_consent_cancellation_and_allow_google_user_to_set_password(): void
    {
        $this->configureGoogleOAuth();

        $cancelResponse = $this->get(route('auth.google.callback', ['error' => 'access_denied']));
        $cancelResponse->assertRedirect(route('login'))
            ->assertSessionHasErrors('google');
        $this->assertGuest();

        $googleUser = User::factory()->create([
            'password' => null,
            'google_id' => 'google-no-pass-3003',
        ]);

        $pwResponse = $this
            ->actingAs($googleUser)
            ->from('/settings/password')
            ->put('/settings/password', [
                'password' => 'MiClaveSegura#2026',
                'password_confirmation' => 'MiClaveSegura#2026',
            ]);

        $pwResponse->assertSessionHasNoErrors()
            ->assertRedirect('/settings/password');

        $this->assertTrue(Hash::check('MiClaveSegura#2026', $googleUser->refresh()->password));
    }
}
