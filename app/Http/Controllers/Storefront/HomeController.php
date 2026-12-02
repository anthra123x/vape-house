<?php

namespace App\Http\Controllers\Storefront;

use App\Domains\Catalog\Services\CatalogService;
use App\Domains\Promotions\DTOs\CouponData;
use App\Domains\Promotions\Models\Coupon;
use App\Domains\Promotions\Services\PromotionEngineService;
use App\Domains\Shared\Support\StorefrontCache;
use App\Domains\Shipping\Services\ShippingRateService;
use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function __invoke(
        CatalogService $catalogService,
        ShippingRateService $shippingRateService,
        PromotionEngineService $promotionEngine,
    ): Response {
        $featuredDrops = $catalogService->featuredDrops(7)->values()->all();
        $categories = $catalogService->categories();

        $activeCoupons = StorefrontCache::remember('coupons:home_active', 120, static function (): array {
            $now = now();

            return Coupon::query()
                ->where('is_active', true)
                ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
                ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>=', $now))
                ->orderByDesc('id')
                ->limit(3)
                ->get()
                ->map(fn (Coupon $coupon) => CouponData::fromModel($coupon))
                ->values()
                ->all();
        });

        $activeGifts = $promotionEngine->activeGiftRules()->take(3)->values()->all();
        $shippingHighlights = $shippingRateService->quoteAvailableRates(0)->take(3)->values()->all();

        return Inertia::render('welcome', [
            'featuredDrops' => $featuredDrops,
            'categories' => $categories,
            'activeCoupons' => $activeCoupons,
            'activeGifts' => $activeGifts,
            'shippingHighlights' => $shippingHighlights,
        ]);
    }
}
