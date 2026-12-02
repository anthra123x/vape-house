<?php

namespace App\Domains\Catalog\DTOs;

use App\Domains\Catalog\Models\Category;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class CategoryData extends Data
{
    public function __construct(
        public int $id,
        public string $name,
        public string $slug,
        public ?string $iconKey,
        public ?string $description,
        public int $sortOrder,
        public int $productsCount = 0,
    ) {}

    public static function fromModel(Category $category): self
    {
        return new self(
            id: $category->id,
            name: $category->name,
            slug: $category->slug,
            iconKey: $category->icon_key,
            description: $category->description,
            sortOrder: $category->sort_order,
            productsCount: (int) ($category->products_count ?? 0),
        );
    }
}

