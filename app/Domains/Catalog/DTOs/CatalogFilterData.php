<?php

namespace App\Domains\Catalog\DTOs;

use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class CatalogFilterData extends Data
{
    private const ALLOWED_SORTS = ['featured', 'price_asc', 'price_desc', 'newest'];

    public function __construct(
        public ?string $search = null,
        public ?string $category = null,
        public ?string $brand = null,
        public ?int $nicotine = null,
        public ?string $sort = 'featured',
    ) {}

    public static function fromRequest(Request $request): self
    {
        $rawSearch = trim((string) $request->query('search', ''));
        $search = $rawSearch !== '' ? Str::limit($rawSearch, 100, '') : null;

        $category = self::sanitizeSlugFilter($request->query('category'));
        $brand = self::sanitizeSlugFilter($request->query('brand'));

        $nicotine = null;
        if ($request->filled('nicotine')) {
            $validated = filter_var(
                $request->query('nicotine'),
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 0, 'max_range' => 200]]
            );

            // Sentinel -1 fits PostgreSQL smallint safely without aliasing malformed text to 0mg.
            $nicotine = $validated !== false ? (int) $validated : -1;
        }

        $rawSort = trim((string) $request->query('sort', 'featured'));
        $sort = in_array($rawSort, self::ALLOWED_SORTS, true) ? $rawSort : 'featured';

        return new self(
            search: $search,
            category: $category,
            brand: $brand,
            nicotine: $nicotine,
            sort: $sort,
        );
    }

    private static function sanitizeSlugFilter(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);
        if ($trimmed === '') {
            return null;
        }

        if (strlen($trimmed) > 120 || preg_match('/^[a-z0-9-]+$/i', $trimmed) !== 1) {
            return '__invalid__';
        }

        return strtolower($trimmed);
    }
}
