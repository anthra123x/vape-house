<?php

namespace App\Domains\Catalog\DTOs;

use App\Domains\Catalog\Models\Product;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Shared\Enums\ProductType;
use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class ProductCardData extends Data
{
    /**
     * @param  array<int, ProductVariantData>  $variants
     */
    public function __construct(
        public int $id,
        public string $name,
        public string $slug,
        public ?string $tagline,
        public ProductType $productType,
        public string $brandName,
        public string $brandSlug,
        public string $categoryName,
        public string $categorySlug,
        public ?int $puffsCount,
        public ?int $batteryMah,
        public ?float $capacityMl,
        public string $imagePath,
        public ?string $badgeText,
        public bool $isFeatured,
        public int $minPriceCop,
        public ?int $compareAtPriceCop,
        public int $totalStock,
        public int $defaultVariantId,
        #[DataCollectionOf(ProductVariantData::class)]
        public array $variants,
    ) {}

    public static function fromModel(Product $product): self
    {
        $activeVariants = $product->variants->where('is_active', true)->values();
        $defaultVariant = $activeVariants->firstWhere('is_default', true) ?? $activeVariants->first();

        $minPrice = $activeVariants->min('price_cop') ?? 0;
        $totalStock = $activeVariants->sum(fn (ProductVariant $v) => $v->availableStock());

        return new self(
            id: $product->id,
            name: $product->name,
            slug: $product->slug,
            tagline: $product->tagline,
            productType: $product->product_type,
            brandName: $product->brand->name,
            brandSlug: $product->brand->slug,
            categoryName: $product->category->name,
            categorySlug: $product->category->slug,
            puffsCount: $product->puffs_count,
            batteryMah: $product->battery_mah,
            capacityMl: $product->capacity_ml,
            imagePath: $product->image_path,
            badgeText: $product->badge_text,
            isFeatured: $product->is_featured,
            minPriceCop: (int) $minPrice,
            compareAtPriceCop: $defaultVariant?->compare_at_price_cop,
            totalStock: (int) $totalStock,
            defaultVariantId: (int) ($defaultVariant?->id ?? 0),
            variants: $activeVariants
                ->map(fn (ProductVariant $v) => ProductVariantData::fromModel($v))
                ->all(),
        );
    }
}

