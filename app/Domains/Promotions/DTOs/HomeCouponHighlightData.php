<?php

namespace App\Domains\Promotions\DTOs;

use App\Domains\Promotions\Models\Coupon;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class HomeCouponHighlightData extends Data
{
    public function __construct(
        public int $id,
        public string $code,
        public string $name,
        public int $minOrderCop,
    ) {}

    public static function fromModel(Coupon $coupon): self
    {
        return new self(
            id: $coupon->id,
            code: $coupon->code,
            name: $coupon->name,
            minOrderCop: $coupon->min_order_cop,
        );
    }
}
