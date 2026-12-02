<?php

namespace App\Http\Middleware;

use App\Domains\Cart\Services\CartService;
use App\Domains\Shared\Enums\UserRole;
use Illuminate\Http\Request;
use Inertia\Middleware;
use Tighten\Ziggy\Ziggy;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function __construct(
        private readonly CartService $cartService,
    ) {}

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $whatsappDigits = preg_replace('/\D+/', '', (string) config('store.whatsapp.number')) ?: null;
        $ageGateBlocked = $request->hasSession() && (bool) $request->session()->get('age_gate_blocked', false);
        $sessionAgeVerified = $request->hasSession() && $request->session()->get('age_verified_18') === true;

        return array_merge(parent::share($request), [
            'name' => config('app.name'),
            'store' => [
                'brandName' => config('store.brand_name'),
                'brandTagline' => config('store.brand_tagline'),
                'currency' => config('store.currency'),
                'minAge' => config('store.min_age'),
                'loyaltyPointValueCop' => config('store.loyalty.point_value_cop'),
                'promotionsEnabled' => (bool) config('store.promotions_enabled', true),
                'ivaRate' => (int) config('store.legal.iva_rate', 19),
                'legal' => [
                    'businessName' => config('store.legal.business_name'),
                    'nit' => config('store.legal.nit'),
                    'address' => config('store.legal.address'),
                    'email' => config('store.legal.email'),
                ],
                'whatsapp' => [
                    'enabled' => $whatsappDigits !== null,
                    'number' => $whatsappDigits,
                    'display' => config('store.whatsapp.display') ?: null,
                    'defaultMessage' => config('store.whatsapp.default_message'),
                    'contactEmail' => config('store.legal.email', 'hola@vaprz.co'),
                ],
            ],
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role?->value ?? UserRole::Customer->value,
                    'isAdmin' => $user->isAdmin(),
                    'phone' => $user->phone,
                    'document_type' => $user->document_type ?? 'CC',
                    'document_id' => $user->document_id,
                    'loyalty_points' => $user->loyalty_points ?? 0,
                    'lifetime_spent_cop' => $user->lifetime_spent_cop ?? 0,
                    'age_verified_at' => $user->age_verified_at?->toIso8601String(),
                    'email_verified_at' => $user->email_verified_at?->toIso8601String(),
                    'has_password' => $user->password !== null,
                ] : null,
            ],
            'cart' => fn () => $this->cartService->getCartData($request),
            'ageGateAccepted' => ! $ageGateBlocked && ($sessionAgeVerified || $request->cookie('vaprz_age_18') === '1' || ($user?->isAgeVerified() ?? false)),
            'ageGateBlocked' => $ageGateBlocked,
            'ziggy' => fn () => $request->header('X-Inertia')
                ? null
                : [
                    ...(new Ziggy)->toArray(),
                    'location' => $request->url(),
                ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ]);
    }
}
