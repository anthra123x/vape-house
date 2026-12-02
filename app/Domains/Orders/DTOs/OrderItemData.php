<?php

namespace App\Domains\Orders\DTOs;

use App\Domains\Orders\Models\OrderItem;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class OrderItemData extends Data
{
    public function __construct(
        public int $id,
        public string $productName,
        public string $variantLabel,
        public string $sku,
        public int $unitPriceCop,
        public int $quantity,
        public int $lineTotalCop,
        public bool $isGift,
    ) {}

    public static function fromModel(OrderItem $item): self
    {
        return new self(
            id: $item->id,
            productName: $item->product_name,
            variantLabel: $item->variant_label,
            sku: $item->sku,
            unitPriceCop: $item->unit_price_cop,
            quantity: $item->quantity,
            lineTotalCop: $item->line_total_cop,
            isGift: $item->is_gift,
        );
    }
}

