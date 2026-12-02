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
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CartService
{
    public const COOKIE_NAME = 'vaprz_cart_token';

    public function __construct(
        private readonly PromotionEngineService $promotionEngine,
    ) {}

    public function resolveOrCreateCart(Request $request): Cart
    {
        $user = $request->user();
        $token = $this->readSessionToken($request);

        if ($user) {
            $userCart = Cart::query()->where('user_id', $user->id)->first();
            if ($userCart) {
                return $userCart;
            }
        }

        if ($token) {
            $tokenCart = Cart::query()->where('session_token', $token)->first();
            if ($tokenCart) {
                if ($user && $tokenCart->user_id === null) {
                    $tokenCart->update(['user_id' => $user->id]);
                }

                return $tokenCart;
            }
        }

        $newToken = (string) Str::uuid();
        Cookie::queue(cookie(
            self::COOKIE_NAME,
            $newToken,
            60 * 24 * 30,
            '/',
            null,
            $request->isSecure(),
            true,
            false,
            'lax'
        ));

        try {
            return Cart::create([
                'user_id' => $user?->id,
                'session_token' => $newToken,
            ]);
        } catch (UniqueConstraintViolationException) {
            if ($user) {
                $existingUserCart = Cart::query()->where('user_id', $user->id)->first();
                if ($existingUserCart) {
                    return $existingUserCart;
                }
            }

            return Cart::query()->where('session_token', $newToken)->firstOrFail();
        }
    }

    public function findExistingCart(Request $request): ?Cart
    {
        $user = $request->user();
        if ($user) {
            $userCart = Cart::query()->where('user_id', $user->id)->first();
            if ($userCart) {
                return $userCart;
            }
        }

        $token = $this->readSessionToken($request);

        return $token ? Cart::query()->where('session_token', $token)->first() : null;
    }

    public function getCartData(Request $request): CartData
    {
        $cart = $this->findExistingCart($request);

        if (! $cart) {
            $promotions = $this->promotionEngine->evaluateGifts(0, $request->user());

            return new CartData(
                id: 0,
                items: [],
                itemsCount: 0,
                subtotalCop: 0,
                discountCop: 0,
                freeShippingFromCoupon: false,
                estimatedEarnablePoints: 0,
                appliedCoupon: null,
                promotions: $promotions,
            );
        }

        return $this->hydrateCartData($cart, $request->user());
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
            } else {
                $cart->update(['coupon_id' => null]);
            }
        }

        $afterDiscount = max(0, $subtotalCop - $discountCop);
        $promotions = $this->promotionEngine->evaluateGifts($afterDiscount, $user);

        return new CartData(
            id: $cart->id,
            items: $items,
            itemsCount: $itemsCount,
            subtotalCop: $subtotalCop,
            discountCop: $discountCop,
            freeShippingFromCoupon: $freeShippingFromCoupon,
            estimatedEarnablePoints: $this->promotionEngine->calculateEarnablePoints($afterDiscount),
            appliedCoupon: $appliedCoupon,
            promotions: $promotions,
        );
    }

    public function addItem(Request $request, int $variantId, int $quantity): CartData
    {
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
                CartItem::create([
                    'cart_id' => $cart->id,
                    'product_variant_id' => $variant->id,
                    'quantity' => $targetQty,
                ]);
            }
        });

        return $this->hydrateCartData($cart, $request->user());
    }

    public function updateItemQuantity(Request $request, CartItem $item, int $quantity): CartData
    {
        $cart = $this->resolveOrCreateCart($request);
        abort_unless($item->cart_id === $cart->id, 403);

        if ($quantity <= 0) {
            $item->delete();

            return $this->hydrateCartData($cart, $request->user());
        }

        $item->load('variant.product');
        if ($item->variant->availableStock() < $quantity) {
            throw new InsufficientStockException(
                "Solo hay {$item->variant->availableStock()} unidades disponibles de {$item->variant->flavor}."
            );
        }

        $item->update(['quantity' => $quantity]);

        return $this->hydrateCartData($cart, $request->user());
    }

    public function removeItem(Request $request, CartItem $item): CartData
    {
        $cart = $this->resolveOrCreateCart($request);
        abort_unless($item->cart_id === $cart->id, 403);
        $item->delete();

        return $this->hydrateCartData($cart, $request->user());
    }

    public function applyCoupon(Request $request, string $code): CartData
    {
        $cart = $this->resolveOrCreateCart($request);
        $current = $this->hydrateCartData($cart, $request->user());

        $coupon = $this->promotionEngine->findUsableCoupon($code, $current->subtotalCop, $request->user());
        $cart->update(['coupon_id' => $coupon?->id]);

        return $this->hydrateCartData($cart, $request->user());
    }

    public function removeCoupon(Request $request): CartData
    {
        $cart = $this->resolveOrCreateCart($request);
        $cart->update(['coupon_id' => null]);

        return $this->hydrateCartData($cart, $request->user());
    }

    public function readSessionToken(Request $request): ?string
    {
        $token = $request->cookie(self::COOKIE_NAME);

        return is_string($token) && Str::isUuid($token) ? $token : null;
    }
}
