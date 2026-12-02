<?php

namespace App\Domains\Promotions\DTOs;

use App\Domains\Promotions\Models\GiftRule;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class GiftRuleData extends Data
{
    public function __construct(
        public int $id,
        public string $name,
        public ?string $description,
        public int $minOrderCop,
        public int $giftProductVariantId,
        public string $giftLabel,
        public string $variantName,
        public string $variantFlavor,
        public string $productImagePath,
        public bool $requiresAccount,
        public bool $isActive,
    ) {}

    public static function fromModel(GiftRule $rule): self
    {
        return new self(
            id: $rule->id,
            name: $rule->name,
            description: $rule->description,
            minOrderCop: $rule->min_order_cop,
            giftProductVariantId: $rule->gift_product_variant_id,
            giftLabel: $rule->gift_label,
            variantName: $rule->giftVariant->product->name,
            variantFlavor: $rule->giftVariant->flavor,
            productImagePath: $rule->giftVariant->product->image_path,
            requiresAccount: $rule->requires_account,
            isActive: $rule->is_active,
        );
    }
}

