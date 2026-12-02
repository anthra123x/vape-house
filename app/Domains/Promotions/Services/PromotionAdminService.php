<?php

namespace App\Domains\Promotions\Services;

use App\Domains\Promotions\Models\Coupon;
use App\Domains\Promotions\Models\GiftRule;
use App\Domains\Shared\Enums\DiscountType;
use App\Domains\Shared\Support\StorefrontCache;

class PromotionAdminService
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function createCoupon(array $data): Coupon
    {
        $coupon = Coupon::create([
            'code' => strtoupper(trim((string) $data['code'])),
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'discount_type' => DiscountType::from((string) $data['discount_type']),
            'discount_value' => (int) $data['discount_value'],
            'min_order_cop' => (int) $data['min_order_cop'],
            'max_discount_cop' => isset($data['max_discount_cop']) && $data['max_discount_cop'] !== '' ? (int) $data['max_discount_cop'] : null,
            'max_uses' => isset($data['max_uses']) && $data['max_uses'] !== '' ? (int) $data['max_uses'] : null,
            'max_uses_per_user' => isset($data['max_uses_per_user']) && $data['max_uses_per_user'] !== '' ? (int) $data['max_uses_per_user'] : null,
            'requires_account' => (bool) $data['requires_account'],
            'expires_at' => $data['expires_at'] ?? null,
            'is_active' => true,
        ]);

        StorefrontCache::invalidate('promotions');

        return $coupon;
    }

    public function toggleCoupon(Coupon $coupon): Coupon
    {
        $coupon->update(['is_active' => ! $coupon->is_active]);
        StorefrontCache::invalidate('promotions');

        return $coupon->refresh();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createGiftRule(array $data): GiftRule
    {
        $rule = GiftRule::create([
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'min_order_cop' => (int) $data['min_order_cop'],
            'gift_product_variant_id' => (int) $data['gift_product_variant_id'],
            'gift_label' => $data['gift_label'],
            'requires_account' => (bool) $data['requires_account'],
            'is_active' => true,
        ]);

        StorefrontCache::invalidate('promotions');

        return $rule;
    }

    public function toggleGiftRule(GiftRule $giftRule): GiftRule
    {
        $giftRule->update(['is_active' => ! $giftRule->is_active]);
        StorefrontCache::invalidate('promotions');

        return $giftRule->refresh();
    }
}
