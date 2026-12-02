<?php

namespace App\Domains\Catalog\DTOs;

use App\Domains\Catalog\Models\Brand;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class BrandData extends Data
{
    public function __construct(
        public int $id,
        public string $name,
        public string $slug,
        public ?string $originCountry,
    ) {}

    public static function fromModel(Brand $brand): self
    {
        return new self(
            id: $brand->id,
            name: $brand->name,
            slug: $brand->slug,
            originCountry: $brand->origin_country,
        );
    }
}

