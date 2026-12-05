<?php

namespace App\Domains\Promotions\DTOs;

use App\Domains\Promotions\Models\GiftRule;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class HomeGiftHighlightData extends Data
{
    public function __construct(
        public int $id,
        public int $minOrderCop,
        public string $giftLabel,
    ) {}

    public static function fromModel(GiftRule $rule): self
    {
        return new self(
            id: $rule->id,
            minOrderCop: $rule->min_order_cop,
            giftLabel: $rule->gift_label,
        );
    }
}
