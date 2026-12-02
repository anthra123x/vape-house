<?php

namespace App\Domains\Catalog\DTOs;

use App\Domains\Catalog\Models\ProductVariant;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class ProductVariantData extends Data
{
    public function __construct(
        public int $id,
        public int $productId,
        public string $sku,
        public string $flavor,
        public int $nicotineMg,
        public ?string $colorName,
        public ?string $colorHex,
        public int $priceCop,
        public ?int $compareAtPriceCop,
        public int $availableStock,
        public bool $isDefault,
        public bool $isActive,
    ) {}

    public static function fromModel(ProductVariant $variant): self
    {
        return new self(
            id: $variant->id,
            productId: $variant->product_id,
            sku: $variant->sku,
            flavor: $variant->flavor,
            nicotineMg: $variant->nicotine_mg,
            colorName: $variant->color_name,
            colorHex: $variant->color_hex,
            priceCop: $variant->price_cop,
            compareAtPriceCop: $variant->compare_at_price_cop,
            availableStock: $variant->availableStock(),
            isDefault: $variant->is_default,
            isActive: $variant->is_active,
        );
    }
}

