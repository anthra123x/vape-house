<?php

namespace App\Domains\Promotions\DTOs;

use App\Domains\Promotions\Models\Coupon;
use App\Domains\Shared\Enums\DiscountType;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class CouponData extends Data
{
    public function __construct(
        public int $id,
        public string $code,
        public string $name,
        public ?string $description,
        public DiscountType $discountType,
        public int $discountValue,
        public int $minOrderCop,
        public ?int $maxDiscountCop,
        public ?int $maxUses,
        public int $usesCount,
        public bool $requiresAccount,
        public bool $isActive,
        public ?string $expiresAt,
    ) {}

    public static function fromModel(Coupon $coupon): self
    {
        return new self(
            id: $coupon->id,
            code: $coupon->code,
            name: $coupon->name,
            description: $coupon->description,
            discountType: $coupon->discount_type,
            discountValue: $coupon->discount_value,
            minOrderCop: $coupon->min_order_cop,
            maxDiscountCop: $coupon->max_discount_cop,
            maxUses: $coupon->max_uses,
            usesCount: $coupon->uses_count,
            requiresAccount: $coupon->requires_account,
            isActive: $coupon->is_active,
            expiresAt: $coupon->expires_at?->toIso8601String(),
        );
    }
}

