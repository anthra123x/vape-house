<?php

namespace App\Domains\Catalog\Services;

use App\Domains\Catalog\DTOs\BrandData;
use App\Domains\Catalog\DTOs\CatalogFilterData;
use App\Domains\Catalog\DTOs\CategoryData;
use App\Domains\Catalog\DTOs\ProductCardData;
use App\Domains\Catalog\DTOs\ProductDetailData;
use App\Domains\Catalog\Models\Brand;
use App\Domains\Catalog\Models\Category;
use App\Domains\Catalog\Models\Product;
use App\Domains\Catalog\Repositories\CatalogRepository;
use App\Domains\Shared\Support\StorefrontCache;
use Illuminate\Support\Collection;

class CatalogService
{
    public function __construct(
        private readonly CatalogRepository $repository,
    ) {}

    /**
     * @return Collection<int, ProductCardData>
     */
    public function featuredDrops(int $limit = 6): Collection
    {
        $items = StorefrontCache::remember("featured_drops:{$limit}", 1800, function () use ($limit): array {
            return $this->repository->featuredProducts($limit)
                ->map(fn (Product $product) => ProductCardData::fromModel($product))
                ->values()
                ->all();
        });

        return collect($items);
    }

    /**
     * @return array{
     *   items: array<int, ProductCardData>,
     *   pagination: array{currentPage: int, lastPage: int, total: int, perPage: int}
     * }
     */
    public function listCatalog(CatalogFilterData $filter, int $perPage = 12, int $page = 1): array
    {
        $isInvalidSentinel = $filter->category === '__invalid__'
            || $filter->brand === '__invalid__'
            || $filter->nicotine === -1;

        if (! $isInvalidSentinel && $page <= 20) {
            $cacheKey = 'catalog:'.md5((string) json_encode([
                $filter->search,
                $filter->category,
                $filter->brand,
                $filter->nicotine,
                $filter->sort,
                $perPage,
                $page,
            ]));

            $cached = StorefrontCache::get($cacheKey);
            if (is_array($cached)) {
                return $cached;
            }

            $fresh = $this->executeCatalogQuery($filter, $perPage, $page);

            // Only cache searches that yield real matches to avoid cache-key exhaustion from fuzzing.
            if ($filter->search === null || $fresh['items'] !== []) {
                StorefrontCache::put($cacheKey, $fresh, $filter->search === null ? 1800 : 90);
            }

            return $fresh;
        }

        return $this->executeCatalogQuery($filter, $perPage, $page);
    }

    /**
     * @return array{product: ProductDetailData, related: array<int, ProductCardData>}
     */
    public function getProductDetail(string $slug): array
    {
        return StorefrontCache::remember('product:'.sha1($slug), 1800, function () use ($slug): array {
            $product = $this->repository->findActiveBySlug($slug);
            abort_if($product === null, 404);

            $related = $this->repository->relatedProducts($product)
                ->map(fn (Product $item) => ProductCardData::fromModel($item))
                ->values()
                ->all();

            return [
                'product' => ProductDetailData::fromModel($product),
                'related' => $related,
            ];
        });
    }

    /**
     * @return array<int, CategoryData>
     */
    public function categories(): array
    {
        return StorefrontCache::remember('categories', 1800, function (): array {
            return $this->repository->activeCategories()
                ->map(fn (Category $category) => CategoryData::fromModel($category))
                ->values()
                ->all();
        }, withLock: false);
    }

    /**
     * @return array<int, BrandData>
     */
    public function brands(): array
    {
        return StorefrontCache::remember('brands', 1800, function (): array {
            return $this->repository->activeBrands()
                ->map(fn (Brand $brand) => BrandData::fromModel($brand))
                ->values()
                ->all();
        }, withLock: false);
    }

    /**
     * @return array{products: array<int, array{slug: string, lastmod: string}>, categories: array<int, string>}
     */
    public function activeSitemapEntries(): array
    {
        return StorefrontCache::remember('seo:sitemap_entries', 1800, function (): array {
            $products = $this->repository->activeSitemapProducts()
                ->map(fn (Product $product): array => [
                    'slug' => $product->slug,
                    'lastmod' => $product->updated_at?->toAtomString() ?? now()->toAtomString(),
                ])
                ->values()
                ->all();

            $categories = collect($this->categories())
                ->pluck('slug')
                ->filter(fn (mixed $slug): bool => is_string($slug) && $slug !== '')
                ->values()
                ->all();

            return [
                'products' => $products,
                'categories' => $categories,
            ];
        }, 'catalog', withLock: false);
    }

    /**
     * @return array{
     *   items: array<int, ProductCardData>,
     *   pagination: array{currentPage: int, lastPage: int, total: int, perPage: int}
     * }
     */
    private function executeCatalogQuery(CatalogFilterData $filter, int $perPage, int $page): array
    {
        $paginator = $this->repository->paginateCatalog($filter, $perPage, $page);

        return [
            'items' => $paginator->getCollection()
                ->map(fn (Product $product) => ProductCardData::fromModel($product))
                ->values()
                ->all(),
            'pagination' => [
                'currentPage' => $paginator->currentPage(),
                'lastPage' => $paginator->lastPage(),
                'total' => $paginator->total(),
                'perPage' => $paginator->perPage(),
            ],
        ];
    }
}
