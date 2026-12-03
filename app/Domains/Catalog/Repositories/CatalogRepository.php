<?php

namespace App\Domains\Catalog\Repositories;

use App\Domains\Catalog\DTOs\CatalogFilterData;
use App\Domains\Catalog\Models\Brand;
use App\Domains\Catalog\Models\Category;
use App\Domains\Catalog\Models\Product;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class CatalogRepository
{
    /**
     * @return Collection<int, Product>
     */
    public function featuredProducts(int $limit = 6): Collection
    {
        return Product::query()
            ->with(['brand', 'category', 'variants' => fn ($q) => $q->where('is_active', true)->orderBy('id')])
            ->where('is_active', true)
            ->orderByDesc('is_featured')
            ->orderBy('id')
            ->limit($limit)
            ->get();
    }

    public function paginateCatalog(CatalogFilterData $filter, int $perPage = 12, ?int $page = null): LengthAwarePaginator
    {
        $query = Product::query()
            ->with(['brand', 'category', 'variants' => fn ($q) => $q->where('is_active', true)->orderBy('id')])
            ->where('is_active', true);

        if ($filter->search) {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], trim($filter->search));
            $term = '%'.$escaped.'%';
            $query->where(function (Builder $q) use ($term): void {
                $q->where('name', 'ilike', $term)
                    ->orWhere('tagline', 'ilike', $term)
                    ->orWhereHas('variants', fn (Builder $vq) => $vq->where('flavor', 'ilike', $term))
                    ->orWhereHas('brand', fn (Builder $bq) => $bq->where('name', 'ilike', $term));
            });
        }

        if ($filter->category) {
            $query->whereHas('category', fn (Builder $q) => $q->where('slug', $filter->category));
        }

        if ($filter->brand) {
            $query->whereHas('brand', fn (Builder $q) => $q->where('slug', $filter->brand));
        }

        if ($filter->nicotine !== null) {
            $query->whereHas('variants', fn (Builder $q) => $q->where('is_active', true)->where('nicotine_mg', $filter->nicotine));
        }

        match ($filter->sort) {
            'price_asc' => $query
                ->withMin(['variants as min_active_price_cop' => fn (Builder $q) => $q->where('is_active', true)], 'price_cop')
                ->orderBy('min_active_price_cop')
                ->orderBy('id'),
            'price_desc' => $query
                ->withMin(['variants as min_active_price_cop' => fn (Builder $q) => $q->where('is_active', true)], 'price_cop')
                ->orderByDesc('min_active_price_cop')
                ->orderBy('id'),
            'newest' => $query->orderByDesc('created_at'),
            default => $query->orderByDesc('is_featured')->orderBy('id'),
        };

        return $query->paginate($perPage, ['*'], 'page', $page)->withQueryString();
    }

    public function findActiveBySlug(string $slug): ?Product
    {
        return Product::query()
            ->with(['brand', 'category', 'variants' => fn ($q) => $q->where('is_active', true)->orderBy('id')])
            ->where('slug', $slug)
            ->where('is_active', true)
            ->first();
    }

    /**
     * @return Collection<int, Product>
     */
    public function relatedProducts(Product $product, int $limit = 3): Collection
    {
        return Product::query()
            ->with(['brand', 'category', 'variants' => fn ($q) => $q->where('is_active', true)->orderBy('id')])
            ->where('is_active', true)
            ->where('id', '!=', $product->id)
            ->where('category_id', $product->category_id)
            ->limit($limit)
            ->get();
    }

    /**
     * @return Collection<int, Category>
     */
    public function activeCategories(): Collection
    {
        return Category::query()
            ->where('is_active', true)
            ->withCount(['products' => fn (Builder $q) => $q->where('is_active', true)])
            ->orderBy('sort_order')
            ->get();
    }

    /**
     * @return Collection<int, Brand>
     */
    public function activeBrands(): Collection
    {
        return Brand::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get();
    }

    /**
     * @return Collection<int, Product>
     */
    public function activeSitemapProducts(): Collection
    {
        return Product::query()
            ->where('is_active', true)
            ->select(['id', 'slug', 'updated_at'])
            ->orderByDesc('is_featured')
            ->orderBy('id')
            ->get();
    }
}
