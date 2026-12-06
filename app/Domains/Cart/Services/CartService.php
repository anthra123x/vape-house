<?php

namespace App\Domains\Cart\Services;

use App\Domains\Cart\DTOs\CartData;
use App\Domains\Cart\DTOs\CartItemData;
use App\Domains\Cart\Models\Cart;
use App\Domains\Cart\Models\CartItem;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Inventory\Exceptions\InsufficientStockException;
use App\Domains\Promotions\Services\PromotionEngineService;
use App\Domains\Shared\Exceptions\DomainException;
use App\Domains\Shared\Support\MoneyCop;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CartService
{
    public const COOKIE_NAME = 'vaprz_cart_token';

    private const MAX_CART_LINES = 40;

    private static ?Cart $requestCart = null;

    private static bool $requestCartLoaded = false;

    private static ?string $requestScope = null;

    private static ?CartData $requestCartData = null;

    private static ?string $requestDataScope = null;

    public function __construct(
        private readonly PromotionEngineService $promotionEngine,
    ) {}

    public static function flushMemory(): void
    {
        self::$requestCart = null;
        self::$requestCartLoaded = false;
        self::$requestScope = null;
        self::$requestCartData = null;
        self::$requestDataScope = null;
    }

    public function resolveOrCreateCart(Request $request): Cart
    {
        $scope = $this->resolveScope($request);
        if ($scope !== 'g:anon' && self::$requestScope === $scope && self::$requestCart !== null) {
            return self::$requestCart;
        }

        $user = $request->user();
        $token = $this->readSessionToken($request);

        if ($user) {
            $userCart = Cart::query()->where('user_id', $user->id)->first();
            if ($userCart) {
                $this->forgetForeignCartCookieIfMismatch($request, $user, $token, $userCart);

                return $this->rememberCart($scope, $userCart);
            }
        }

        if ($token) {
            $tokenCart = $this->resolveTokenCartForActor($request, $user, $token);
            if ($tokenCart) {
                if ($user && $tokenCart->user_id === null) {
                    $tokenCart->update(['user_id' => $user->id]);
                }

                return $this->rememberCart($scope, $tokenCart);
            }
        }

        $newToken = (string) Str::uuid();
        $this->queueCartTokenCookie($request, $newToken);

        try {
            $created = Cart::create([
                'user_id' => $user?->id,
                'session_token' => $newToken,
            ]);

            return $this->rememberCart($user ? 'u:'.$user->id : 'g:'.$newToken, $created);
        } catch (UniqueConstraintViolationException) {
            if ($user) {
                $existingUserCart = Cart::query()->where('user_id', $user->id)->first();
                if ($existingUserCart) {
                    return $this->rememberCart('u:'.$user->id, $existingUserCart);
                }
            }

            $existingTokenCart = Cart::query()->where('session_token', $newToken)->firstOrFail();

            return $this->rememberCart('g:'.$newToken, $existingTokenCart);
        }
    }

    public function findExistingCart(Request $request): ?Cart
    {
        $scope = $this->resolveScope($request);
        if ($scope !== 'g:anon' && self::$requestScope === $scope && self::$requestCartLoaded) {
            return self::$requestCart;
        }

        $user = $request->user();
        $token = $this->readSessionToken($request);

        if ($user) {
            $userCart = Cart::query()->where('user_id', $user->id)->first();
            if ($userCart) {
                $this->forgetForeignCartCookieIfMismatch($request, $user, $token, $userCart);

                return $this->rememberCart($scope, $userCart);
            }
        }

        $cart = $token ? $this->resolveTokenCartForActor($request, $user, $token) : null;

        return $this->rememberCart($scope, $cart);
    }

    public function getCartData(Request $request): CartData
    {
        $scope = $this->resolveScope($request);
        if ($scope !== 'g:anon' && self::$requestDataScope === $scope && self::$requestCartData !== null) {
            return self::$requestCartData;
        }

        $cart = $this->findExistingCart($request);

        if (! $cart) {
            $promotions = $this->promotionEngine->evaluateGifts(0, $request->user());

            $empty = new CartData(
                id: 0,
                items: [],
                itemsCount: 0,
                subtotalCop: 0,
                discountCop: 0,
                taxRatePercent: (int) config('store.legal.iva_rate', 19),
                includedIvaCop: 0,
                freeShippingFromCoupon: false,
                estimatedEarnablePoints: 0,
                appliedCoupon: null,
                promotions: $promotions,
            );

            if ($scope !== 'g:anon') {
                self::$requestDataScope = $scope;
                self::$requestCartData = $empty;
            }

            return $empty;
        }

        $hydrated = $this->hydrateCartData($cart, $request->user());
        if ($scope !== 'g:anon') {
            self::$requestDataScope = $scope;
            self::$requestCartData = $hydrated;
        }

        return $hydrated;
    }

    public function hydrateCartData(Cart $cart, ?User $user): CartData
    {
        $cart->load([
            'coupon',
            'items.variant.product.brand',
        ]);

        $items = [];
        $itemsCount = 0;
        $subtotalCop = 0;

        foreach ($cart->items as $item) {
            $variant = $item->variant;
            if (! $variant || ! $variant->is_active || ! $variant->product->is_active) {
                continue;
            }

            $lineTotal = $variant->price_cop * $item->quantity;
            $itemsCount += $item->quantity;
            $subtotalCop += $lineTotal;

            $items[] = new CartItemData(
                id: $item->id,
                variantId: $variant->id,
                productId: $variant->product_id,
                productName: $variant->product->name,
                productSlug: $variant->product->slug,
                brandName: $variant->product->brand->name,
                flavor: $variant->flavor,
                nicotineMg: $variant->nicotine_mg,
                sku: $variant->sku,
                imagePath: $variant->product->image_path,
                unitPriceCop: $variant->price_cop,
                quantity: $item->quantity,
                lineTotalCop: $lineTotal,
                availableStock: $variant->availableStock(),
            );
        }

        $appliedCoupon = null;
        $discountCop = 0;
        $freeShippingFromCoupon = false;

        if ($cart->coupon) {
            $usable = $this->promotionEngine->findUsableCoupon(
                $cart->coupon->code,
                $subtotalCop,
                $user,
                throwOnInvalid: false
            );

            if ($usable) {
                $appliedCoupon = $this->promotionEngine->evaluateCoupon($usable, $subtotalCop);
                $discountCop = $appliedCoupon->discountCop;
                $freeShippingFromCoupon = $appliedCoupon->freeShipping;
            }
        }

        $afterDiscount = max(0, $subtotalCop - $discountCop);
        $taxBreakdown = MoneyCop::splitIncludedIva($afterDiscount);
        $promotions = $this->promotionEngine->evaluateGifts($afterDiscount, $user);

        return new CartData(
            id: $cart->id,
            items: $items,
            itemsCount: $itemsCount,
            subtotalCop: $subtotalCop,
            discountCop: $discountCop,
            taxRatePercent: $taxBreakdown['rate'],
            includedIvaCop: $taxBreakdown['ivaCop'],
            freeShippingFromCoupon: $freeShippingFromCoupon,
            estimatedEarnablePoints: $this->promotionEngine->calculateEarnablePoints($afterDiscount),
            appliedCoupon: $appliedCoupon,
            promotions: $promotions,
        );
    }

    public function addItem(Request $request, int $variantId, int $quantity): CartData
    {
        self::flushMemory();
        $cart = $this->resolveOrCreateCart($request);

        DB::transaction(function () use ($cart, $variantId, $quantity): void {
            Cart::query()->whereKey($cart->id)->lockForUpdate()->firstOrFail();

            $variant = ProductVariant::query()
                ->with('product')
                ->whereKey($variantId)
                ->lockForUpdate()
                ->firstOrFail();

            if (! $variant->is_active || ! $variant->product->is_active) {
                throw new DomainException('Esta variante no está disponible actualmente.', 'variant_id', 422);
            }

            $existing = CartItem::query()
                ->where('cart_id', $cart->id)
                ->where('product_variant_id', $variant->id)
                ->lockForUpdate()
                ->first();

            $targetQty = ($existing?->quantity ?? 0) + $quantity;
            if ($variant->availableStock() < $targetQty) {
                throw new InsufficientStockException(
                    "Solo quedan {$variant->availableStock()} unidades de {$variant->product->name} ({$variant->flavor})."
                );
            }

            if ($existing) {
                $existing->update(['quantity' => $targetQty]);
            } else {
                if (CartItem::query()->where('cart_id', $cart->id)->count() >= self::MAX_CART_LINES) {
                    throw new DomainException(
                        'Alcanzaste el límite máximo de '.self::MAX_CART_LINES.' productos distintos en tu carrito.',
                        'variant_id',
                        422
                    );
                }

                CartItem::create([
                    'cart_id' => $cart->id,
                    'product_variant_id' => $variant->id,
                    'quantity' => $targetQty,
                ]);
            }
        });

        self::flushMemory();

        return $this->hydrateCartData($cart->refresh(), $request->user());
    }

    public function updateItemQuantity(Request $request, CartItem $item, int $quantity): CartData
    {
        self::flushMemory();
        $cart = $this->resolveOrCreateCart($request);
        abort_unless($item->cart_id === $cart->id, 403);

        if ($quantity <= 0) {
            $item->delete();
            self::flushMemory();

            return $this->hydrateCartData($cart->refresh(), $request->user());
        }

        DB::transaction(function () use ($cart, $item, $quantity): void {
            Cart::query()->whereKey($cart->id)->lockForUpdate()->firstOrFail();

            $lockedItem = CartItem::query()
                ->whereKey($item->id)
                ->where('cart_id', $cart->id)
                ->lockForUpdate()
                ->firstOrFail();

            $variant = ProductVariant::query()
                ->with('product')
                ->whereKey($lockedItem->product_variant_id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! $variant->is_active || ! $variant->product->is_active) {
                throw new DomainException('Esta variante no está disponible actualmente.', 'variant_id', 422);
            }

            if ($variant->availableStock() < $quantity) {
                throw new InsufficientStockException(
                    "Solo hay {$variant->availableStock()} unidades disponibles de {$variant->flavor}."
                );
            }

            $lockedItem->update(['quantity' => $quantity]);
        });

        self::flushMemory();

        return $this->hydrateCartData($cart->refresh(), $request->user());
    }

    public function removeItem(Request $request, CartItem $item): CartData
    {
        self::flushMemory();
        $cart = $this->resolveOrCreateCart($request);
        abort_unless($item->cart_id === $cart->id, 403);
        $item->delete();
        self::flushMemory();

        return $this->hydrateCartData($cart->refresh(), $request->user());
    }

    public function applyCoupon(Request $request, string $code): CartData
    {
        self::flushMemory();
        $cart = $this->resolveOrCreateCart($request);
        $current = $this->hydrateCartData($cart, $request->user());

        $coupon = $this->promotionEngine->findUsableCoupon($code, $current->subtotalCop, $request->user());
        $cart->update(['coupon_id' => $coupon?->id]);
        self::flushMemory();

        return $this->hydrateCartData($cart->refresh(), $request->user());
    }

    public function removeCoupon(Request $request): CartData
    {
        self::flushMemory();
        $cart = $this->resolveOrCreateCart($request);
        $cart->update(['coupon_id' => null]);
        self::flushMemory();

        return $this->hydrateCartData($cart->refresh(), $request->user());
    }

    public function syncCartCookieAfterAuth(Request $request, User $user): void
    {
        self::flushMemory();
        $token = $this->readSessionToken($request);
        $userCart = Cart::query()->where('user_id', $user->id)->first();

        if ($userCart) {
            if ($token !== $userCart->session_token) {
                $this->queueCartTokenCookie($request, $userCart->session_token);
            }

            return;
        }

        if ($token === null) {
            return;
        }

        $tokenCart = Cart::query()->where('session_token', $token)->first();
        if ($tokenCart !== null && $tokenCart->user_id !== null && $tokenCart->user_id !== $user->id) {
            $this->forgetCartTokenCookie();
        }
    }

    public function readSessionToken(Request $request): ?string
    {
        $token = $request->cookie(self::COOKIE_NAME);

        return is_string($token) && Str::isUuid($token) ? $token : null;
    }

    private function resolveTokenCartForActor(Request $request, ?User $user, string $token): ?Cart
    {
        $tokenCart = Cart::query()->where('session_token', $token)->first();
        if (! $tokenCart) {
            return null;
        }

        $ownerMismatch = $user === null
            ? $tokenCart->user_id !== null
            : ($tokenCart->user_id !== null && $tokenCart->user_id !== $user->id);

        if ($ownerMismatch) {
            $this->forgetCartTokenCookie();

            return null;
        }

        return $tokenCart;
    }

    private function forgetForeignCartCookieIfMismatch(Request $request, User $user, ?string $token, Cart $userCart): void
    {
        if ($token === null || $token === $userCart->session_token) {
            return;
        }

        $this->queueCartTokenCookie($request, $userCart->session_token);
    }

    private function queueCartTokenCookie(Request $request, string $token): void
    {
        Cookie::queue(cookie(
            self::COOKIE_NAME,
            $token,
            60 * 24 * 30,
            '/',
            null,
            $request->isSecure(),
            true,
            false,
            'lax'
        ));
    }

    private function forgetCartTokenCookie(): void
    {
        Cookie::queue(Cookie::forget(self::COOKIE_NAME));
    }

    private function resolveScope(Request $request): string
    {
        $user = $request->user();
        if ($user) {
            return 'u:'.$user->id;
        }

        return 'g:'.($this->readSessionToken($request) ?? 'anon');
    }

    private function rememberCart(string $scope, ?Cart $cart): ?Cart
    {
        if ($scope !== 'g:anon') {
            self::$requestScope = $scope;
            self::$requestCart = $cart;
            self::$requestCartLoaded = true;
        }

        return $cart;
    }
}
