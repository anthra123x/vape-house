<?php

namespace App\Http\Controllers\Storefront;

use App\Domains\Catalog\Services\CatalogService;
use App\Domains\Promotions\Services\PromotionEngineService;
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
        return Inertia::render('welcome', [
            'featuredDrops' => $catalogService->featuredDrops(7)->values()->all(),
            'categories' => $catalogService->categories(),
            'activeCoupons' => $promotionEngine->activeHomeCoupons(3),
            'activeGifts' => $promotionEngine->activeGiftRules()->take(3)->values()->all(),
            'shippingHighlights' => $shippingRateService->quoteAvailableRates(0)->take(3)->values()->all(),
        ]);
    }
}
