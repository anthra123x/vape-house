<?php

namespace App\Domains\Catalog\DTOs;

use App\Domains\Catalog\Models\Product;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class ProductDetailData extends Data
{
    /**
     * @param  array<int, string>  $galleryPaths
     */
    public function __construct(
        public ProductCardData $card,
        public string $description,
        public ?string $coilResistance,
        public array $galleryPaths,
    ) {}

    public static function fromModel(Product $product): self
    {
        return new self(
            card: ProductCardData::fromModel($product),
            description: $product->description,
            coilResistance: $product->coil_resistance,
            galleryPaths: $product->gallery_paths ?? [$product->image_path],
        );
    }
}

