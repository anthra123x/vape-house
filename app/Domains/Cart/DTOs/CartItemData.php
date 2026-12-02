<?php

namespace App\Domains\Cart\DTOs;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class CartItemData extends Data
{
    public function __construct(
        public int $id,
        public int $variantId,
        public int $productId,
        public string $productName,
        public string $productSlug,
        public string $brandName,
        public string $flavor,
        public int $nicotineMg,
        public string $sku,
        public string $imagePath,
        public int $unitPriceCop,
        public int $quantity,
        public int $lineTotalCop,
        public int $availableStock,
    ) {}
}

