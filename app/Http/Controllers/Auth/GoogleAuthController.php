<?php

namespace App\Http\Controllers\Auth;

use App\Domains\Cart\Services\CartService;
use App\Domains\Identity\Actions\AuthenticateWithGoogleAction;
use App\Domains\Shared\Exceptions\DomainException;
use App\Http\Controllers\Controller;
use App\Http\Support\StorefrontStateCookies;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;
use Throwable;

/**
 * Handles Google OAuth 2.0 redirect and callback authentication for guests.
 */
class GoogleAuthController extends Controller
{
    public function redirect(): RedirectResponse
    {
        if (! $this->isConfigured()) {
            return redirect()->route('login')->withErrors([
                'google' => 'El inicio de sesión con Google aún no está habilitado en este entorno.',
            ]);
        }

        return Socialite::driver('google')
            ->redirectUrl($this->resolveCallbackUrl())
            ->redirect();
    }

    public function callback(
        Request $request,
        AuthenticateWithGoogleAction $authenticate,
        CartService $cartService,
    ): RedirectResponse {
        if ($request->filled('error')) {
            return redirect()->route('login')->withErrors([
                'google' => 'Se canceló la autorización con Google. Puedes intentarlo de nuevo o usar tu correo.',
            ]);
        }

        if (! $this->isConfigured()) {
            return redirect()->route('login')->withErrors([
                'google' => 'El inicio de sesión con Google aún no está habilitado en este entorno.',
            ]);
        }

        try {
            $googleUser = Socialite::driver('google')
                ->redirectUrl($this->resolveCallbackUrl())
                ->user();

            $raw = is_array($googleUser->user ?? null) ? $googleUser->user : [];
            $emailVerified = (bool) ($raw['email_verified'] ?? $raw['verified_email'] ?? false);

            $user = $authenticate->execute(
                googleId: (string) $googleUser->getId(),
                email: (string) $googleUser->getEmail(),
                name: (string) ($googleUser->getName() ?: $googleUser->getNickname() ?: 'Cliente VAPRZ'),
                emailVerified: $emailVerified,
                avatarUrl: $googleUser->getAvatar(),
                guestCartToken: $cartService->readSessionToken($request),
            );
        } catch (DomainException $e) {
            return redirect()->route('login')->withErrors([
                'google' => $e->getMessage(),
            ]);
        } catch (InvalidStateException) {
            return redirect()->route('login')->withErrors([
                'google' => 'La sesión de Google expiró antes de completar el ingreso. Intenta nuevamente.',
            ]);
        } catch (Throwable $e) {
            Log::warning('Google OAuth callback failed', [
                'exception' => $e::class,
                'message' => Str::limit($e->getMessage(), 180),
            ]);

            return redirect()->route('login')->withErrors([
                'google' => 'No fue posible iniciar sesión con Google. Inténtalo nuevamente.',
            ]);
        }

        Auth::login($user, true);
        $request->session()->regenerate();
        $cartService->syncCartCookieAfterAuth($request, $user);
        StorefrontStateCookies::markAuthenticated($request, $user);

        return redirect()->intended(route('dashboard', absolute: false));
    }

    private function isConfigured(): bool
    {
        return filled(config('services.google.client_id'))
            && filled(config('services.google.client_secret'));
    }

    private function resolveCallbackUrl(): string
    {
        $configured = config('services.google.redirect');

        if (is_string($configured) && filter_var($configured, FILTER_VALIDATE_URL)) {
            return $configured;
        }

        return url(route('auth.google.callback', absolute: false));
    }
}
