<?php

namespace App\Http\Support;

use App\Domains\Cart\DTOs\CartData;
use App\Domains\Cart\Services\CartService;
use App\Domains\Shared\Enums\UserRole;
use App\Http\Middleware\OptionalStorefrontSessionMiddleware;
use App\Models\User;
use Illuminate\Http\Request;
use Tighten\Ziggy\Ziggy;

class StorefrontInertiaContext
{
    /** @var array<string, array<string, mixed>> */
    private static array $cachedZiggyPayloads = [];

    public function __construct(
        private readonly CartService $cartService,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function buildSharedProps(Request $request): array
    {
        $isStateless = $this->isStatelessRequest($request);
        $user = $isStateless ? null : $request->user();

        $ageGateState = $this->resolveAgeGateState($request, $user, $isStateless);

        return [
            'name' => config('app.name'),
            'publicStorefrontCache' => $isStateless,
            'store' => $this->storeConfig(),
            'auth' => [
                'user' => $this->serializeUser($user),
            ],
            'cart' => fn () => $this->resolveCartProp($request, $isStateless),
            'ageGateAccepted' => $ageGateState['accepted'],
            'ageGateBlocked' => $ageGateState['blocked'],
            'ziggy' => fn () => $this->resolveZiggyProp($request, $user, $isStateless),
            'flash' => [
                'success' => $request->hasSession() ? fn () => $request->session()->get('success') : null,
                'error' => $request->hasSession() ? fn () => $request->session()->get('error') : null,
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function buildClientContext(Request $request): array
    {
        $user = $request->user();
        $ageGateState = $this->resolveAgeGateState($request, $user, false);

        return [
            'auth' => [
                'user' => $this->serializeUser($user),
            ],
            'cart' => $this->cartService->getCartData($request),
            'ageGateAccepted' => $ageGateState['accepted'],
            'ageGateBlocked' => $ageGateState['blocked'],
        ];
    }

    private function isStatelessRequest(Request $request): bool
    {
        return $request->attributes->get(OptionalStorefrontSessionMiddleware::REQUEST_ATTR_STATELESS, false) === true;
    }

    /**
     * @return array<string, mixed>
     */
    private function storeConfig(): array
    {
        $whatsappDigits = preg_replace('/\D+/', '', (string) config('store.whatsapp.number')) ?: null;

        return [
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
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function serializeUser(?User $user): ?array
    {
        if (! $user) {
            return null;
        }

        return [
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
        ];
    }

    private function resolveCartProp(Request $request, bool $isStateless): CartData
    {
        if ($isStateless || $this->shouldSkipCartLookup($request)) {
            return CartData::blank();
        }

        return $this->cartService->getCartData($request);
    }

    private function shouldSkipCartLookup(Request $request): bool
    {
        return $request->routeIs(
            'admin.*',
            'login',
            'register',
            'password.*',
            'profile.*',
            'appearance',
            'verification.*',
        );
    }

    /**
     * @return array{accepted: bool, blocked: bool}
     */
    private function resolveAgeGateState(Request $request, ?User $user, bool $isStateless): array
    {
        if ($isStateless) {
            return ['accepted' => false, 'blocked' => false];
        }

        $ageGateBlocked = $request->hasSession() && (bool) $request->session()->get('age_gate_blocked', false);
        $sessionAgeVerified = $request->hasSession() && $request->session()->get('age_verified_18') === true;
        $accepted = ! $ageGateBlocked && (
            $sessionAgeVerified
            || $request->cookie('vaprz_age_18') === '1'
            || ($user?->isAgeVerified() ?? false)
        );

        return ['accepted' => $accepted, 'blocked' => $ageGateBlocked];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function resolveZiggyProp(Request $request, ?User $user, bool $isStateless): ?array
    {
        $isAdmin = ! $isStateless && ($user?->isAdmin() ?? false);
        $targetScope = match (true) {
            $isAdmin => 'all',
            (! $isStateless && $user !== null)
                || $request->routeIs('password.reset', 'password.store', 'password.confirm', 'password.update', 'verification.*', 'profile.*', 'addresses.*', 'checkout.store', 'checkout.order', 'checkout.confirm-payment') => 'storefront',
            default => 'storefront_public',
        };

        $rank = ['storefront_public' => 1, 'storefront' => 2, 'all' => 3];

        if ($request->header('X-Inertia')) {
            $syncedScope = $request->hasSession() ? (string) $request->session()->get('_ziggy_scope', '') : '';
            $syncedRank = $rank[$syncedScope] ?? 0;

            if ($rank[$targetScope] > $syncedRank) {
                if ($request->hasSession()) {
                    $request->session()->put('_ziggy_scope', $targetScope);
                }

                return $this->compiledZiggy($request, $targetScope);
            }

            return null;
        }

        if ($request->hasSession()) {
            $request->session()->put('_ziggy_scope', $targetScope);
        }

        return $this->compiledZiggy($request, $targetScope);
    }

    /**
     * @return array<string, mixed>
     */
    private function compiledZiggy(Request $request, string $scope): array
    {
        if (! isset(self::$cachedZiggyPayloads[$scope])) {
            $group = $scope === 'all' ? null : $scope;
            $payload = (new Ziggy($group))->toArray();

            foreach (($payload['routes'] ?? []) as $name => $definition) {
                $params = array_flip($definition['parameters'] ?? []);
                $wheres = array_intersect_key($definition['wheres'] ?? [], $params);

                if ($wheres === []) {
                    unset($definition['wheres']);
                } else {
                    $definition['wheres'] = $wheres;
                }

                if (($definition['bindings'] ?? []) === []) {
                    unset($definition['bindings']);
                }

                $payload['routes'][$name] = $definition;
            }

            self::$cachedZiggyPayloads[$scope] = $payload;
        }

        return [
            ...self::$cachedZiggyPayloads[$scope],
            'location' => $request->url(),
        ];
    }
}
