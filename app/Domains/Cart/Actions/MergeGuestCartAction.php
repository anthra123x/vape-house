<?php

namespace App\Domains\Cart\Actions;

use App\Domains\Cart\Models\Cart;
use App\Domains\Cart\Models\CartItem;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class MergeGuestCartAction
{
    public function execute(User $user, ?string $guestSessionToken): void
    {
        if (! $guestSessionToken || ! Str::isUuid($guestSessionToken)) {
            return;
        }

        $guestCart = Cart::query()
            ->with('items.variant')
            ->whereNull('user_id')
            ->where('session_token', $guestSessionToken)
            ->first();

        if (! $guestCart) {
            return;
        }

        DB::transaction(function () use ($user, $guestCart): void {
            $userCart = Cart::query()->with('items')->where('user_id', $user->id)->first();

            if (! $userCart) {
                $guestCart->update(['user_id' => $user->id]);

                return;
            }

            foreach ($guestCart->items as $guestItem) {
                $existing = $userCart->items->firstWhere('product_variant_id', $guestItem->product_variant_id);
                $maxStock = $guestItem->variant?->availableStock() ?? $guestItem->quantity;

                if ($existing) {
                    $existing->update([
                        'quantity' => min(max(1, $maxStock), $existing->quantity + $guestItem->quantity),
                    ]);
                } else {
                    CartItem::create([
                        'cart_id' => $userCart->id,
                        'product_variant_id' => $guestItem->product_variant_id,
                        'quantity' => min(max(1, $maxStock), $guestItem->quantity),
                    ]);
                }
            }

            if ($userCart->coupon_id === null && $guestCart->coupon_id !== null) {
                $userCart->update(['coupon_id' => $guestCart->coupon_id]);
            }

            $guestCart->delete();
        });
    }
}
