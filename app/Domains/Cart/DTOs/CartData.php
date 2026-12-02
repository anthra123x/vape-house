<?php

namespace App\Domains\Cart\DTOs;

use App\Domains\Promotions\DTOs\CouponEvaluationData;
use App\Domains\Promotions\DTOs\PromotionProgressData;
use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class CartData extends Data
{
    /**
     * @param  array<int, CartItemData>  $items
     */
    public function __construct(
        public int $id,
        #[DataCollectionOf(CartItemData::class)]
        public array $items,
        public int $itemsCount,
        public int $subtotalCop,
        public int $discountCop,
        public int $taxRatePercent,
        public int $includedIvaCop,
        public bool $freeShippingFromCoupon,
        public int $estimatedEarnablePoints,
        public ?CouponEvaluationData $appliedCoupon,
        public PromotionProgressData $promotions,
    ) {}
}
