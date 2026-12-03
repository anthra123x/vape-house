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

    public static function blank(?int $taxRatePercent = null): self
    {
        return new self(
            id: 0,
            items: [],
            itemsCount: 0,
            subtotalCop: 0,
            discountCop: 0,
            taxRatePercent: $taxRatePercent ?? (int) config('store.legal.iva_rate', 19),
            includedIvaCop: 0,
            freeShippingFromCoupon: false,
            estimatedEarnablePoints: 0,
            appliedCoupon: null,
            promotions: new PromotionProgressData([], null, 0, false),
        );
    }
}
