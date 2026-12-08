<?php

namespace App\Domains\Catalog\Services;

use App\Domains\Catalog\DTOs\CategoryData;
use App\Domains\Catalog\DTOs\ProductCardData;
use App\Domains\Catalog\Models\Category;
use App\Domains\Catalog\Models\Product;
use App\Domains\Catalog\Repositories\CatalogRepository;
use App\Domains\Promotions\DTOs\HomeCouponHighlightData;
use App\Domains\Promotions\DTOs\HomeGiftHighlightData;
use App\Domains\Promotions\Models\Coupon;
use App\Domains\Promotions\Models\GiftRule;
use App\Domains\Shared\Support\StorefrontCache;
use App\Domains\Shipping\DTOs\HomeShippingHighlightData;
use App\Domains\Shipping\Models\ShippingRate;

class HomePayloadService
{
    public function __construct(
        private readonly CatalogRepository $catalogRepository,
    ) {}

    /**
     * @return array{
     *   featuredDrops: array<int, ProductCardData>,
     *   categories: array<int, CategoryData>,
     *   activeCoupons: array<int, HomeCouponHighlightData>,
     *   activeGifts: array<int, HomeGiftHighlightData>,
     *   shippingHighlights: array<int, HomeShippingHighlightData>,
     * }
     */
    public function getPayload(): array
    {
        $snapshot = StorefrontCache::remember('home:payload:v2', 1800, function (): array {
            $featuredDrops = $this->catalogRepository->featuredProducts(7)
                ->map(fn (Product $product): ProductCardData => ProductCardData::fromModel($product))
                ->values()
                ->all();

            $categories = $this->catalogRepository->activeCategories()
                ->map(fn (Category $category): CategoryData => CategoryData::fromModel($category))
                ->values()
                ->all();

            $coupons = Coupon::query()
                ->where('is_active', true)
                ->orderBy('min_order_cop')
                ->get()
                ->map(fn (Coupon $coupon): array => [
                    'startsAt' => $coupon->starts_at?->toIso8601String(),
                    'expiresAt' => $coupon->expires_at?->toIso8601String(),
                    'dto' => HomeCouponHighlightData::fromModel($coupon),
                ])
                ->values()
                ->all();

            $giftRules = GiftRule::query()
                ->with(['giftVariant'])
                ->where('is_active', true)
                ->orderBy('min_order_cop')
                ->get()
                ->filter(fn (GiftRule $rule): bool => $rule->giftVariant !== null
                    && $rule->giftVariant->is_active
                    && $rule->giftVariant->availableStock() > 0)
                ->map(fn (GiftRule $rule): array => [
                    'startsAt' => $rule->starts_at?->toIso8601String(),
                    'expiresAt' => $rule->expires_at?->toIso8601String(),
                    'dto' => HomeGiftHighlightData::fromModel($rule),
                ])
                ->values()
                ->all();

            $shippingHighlights = ShippingRate::query()
                ->where('is_active', true)
                ->orderBy('base_rate_cop')
                ->limit(3)
                ->get()
                ->map(fn (ShippingRate $rate): HomeShippingHighlightData => HomeShippingHighlightData::fromModel($rate))
                ->values()
                ->all();

            return [
                'featuredDrops' => $featuredDrops,
                'categories' => $categories,
                'coupons' => $coupons,
                'giftRules' => $giftRules,
                'shippingHighlights' => $shippingHighlights,
            ];
        }, 'home');

        $promotionsEnabled = (bool) config('store.promotions_enabled', true);
        $now = now();

        $filterActive = static function (array $entries, int $limit) use ($now): array {
            return collect($entries)
                ->filter(static function (array $entry) use ($now): bool {
                    $startsOk = $entry['startsAt'] === null || $now->greaterThanOrEqualTo($entry['startsAt']);
                    $expiresOk = $entry['expiresAt'] === null || $now->lessThanOrEqualTo($entry['expiresAt']);

                    return $startsOk && $expiresOk;
                })
                ->pluck('dto')
                ->take($limit)
                ->values()
                ->all();
        };

        return [
            'featuredDrops' => $snapshot['featuredDrops'],
            'categories' => $snapshot['categories'],
            'activeCoupons' => $promotionsEnabled ? $filterActive($snapshot['coupons'], 2) : [],
            'activeGifts' => $promotionsEnabled ? $filterActive($snapshot['giftRules'], 3) : [],
            'shippingHighlights' => $snapshot['shippingHighlights'],
        ];
    }
}
