<?php

namespace App\Domains\Cart\Actions;

use App\Domains\Cart\Models\Cart;
use App\Domains\Cart\Models\CartItem;
use App\Domains\Cart\Services\CartService;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class MergeGuestCartAction
{
    private const MAX_CART_LINES = 40;

    public function execute(User $user, ?string $guestSessionToken): void
    {
        if (! $guestSessionToken || ! Str::isUuid($guestSessionToken)) {
            return;
        }

        DB::transaction(function () use ($user, $guestSessionToken): void {
            $guestCart = Cart::query()
                ->with('items.variant.product')
                ->whereNull('user_id')
                ->where('session_token', $guestSessionToken)
                ->lockForUpdate()
                ->first();

            if (! $guestCart) {
                return;
            }

            $userCart = Cart::query()
                ->with('items')
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->first();

            if (! $userCart) {
                $guestCart->update(['user_id' => $user->id]);

                return;
            }

            $currentLines = $userCart->items->count();

            foreach ($guestCart->items as $guestItem) {
                $variant = $guestItem->variant;
                if (! $variant || ! $variant->is_active || ! $variant->product?->is_active) {
                    continue;
                }

                $maxStock = $variant->availableStock();
                if ($maxStock <= 0) {
                    continue;
                }

                $existing = $userCart->items->firstWhere('product_variant_id', $guestItem->product_variant_id);

                if ($existing) {
                    $existing->update([
                        'quantity' => min($maxStock, $existing->quantity + $guestItem->quantity),
                    ]);
                } elseif ($currentLines < self::MAX_CART_LINES) {
                    CartItem::create([
                        'cart_id' => $userCart->id,
                        'product_variant_id' => $guestItem->product_variant_id,
                        'quantity' => min($maxStock, $guestItem->quantity),
                    ]);
                    $currentLines++;
                }
            }

            if ($userCart->coupon_id === null && $guestCart->coupon_id !== null) {
                $userCart->update(['coupon_id' => $guestCart->coupon_id]);
            }

            $guestCart->delete();
        });

        CartService::flushMemory();
    }
}
