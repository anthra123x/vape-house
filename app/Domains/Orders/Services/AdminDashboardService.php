<?php

namespace App\Domains\Orders\Services;

use App\Domains\Catalog\Models\Product;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Orders\DTOs\OrderData;
use App\Domains\Orders\Models\Order;
use App\Domains\Promotions\DTOs\CouponData;
use App\Domains\Promotions\DTOs\GiftRuleData;
use App\Domains\Promotions\Models\Coupon;
use App\Domains\Promotions\Models\GiftRule;
use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Support\StorefrontCache;
use App\Domains\Shipping\Services\ShippingRateService;
use App\Models\User;

class AdminDashboardService
{
    public function __construct(
        private readonly ShippingRateService $shippingRateService,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function getOverviewProps(): array
    {
        return StorefrontCache::remember('admin:overview:v1', 30, function (): array {
            return $this->buildOverviewProps();
        }, 'admin');
    }

    /**
     * @return array<string, mixed>
     */
    private function buildOverviewProps(): array
    {
        $orderStats = Order::query()
            ->selectRaw(
                'COALESCE(SUM(CASE WHEN status <> ? THEN total_cop ELSE 0 END), 0) AS total_revenue_cop, '.
                'COUNT(*) AS orders_count, '.
                'SUM(CASE WHEN status IN (?, ?, ?) THEN 1 ELSE 0 END) AS pending_orders_count',
                [
                    OrderStatus::Cancelled->value,
                    OrderStatus::PendingPayment->value,
                    OrderStatus::Paid->value,
                    OrderStatus::Preparing->value,
                ]
            )
            ->first();

        $totalRevenueCop = (int) ($orderStats?->total_revenue_cop ?? 0);
        $ordersCount = (int) ($orderStats?->orders_count ?? 0);
        $pendingOrdersCount = (int) ($orderStats?->pending_orders_count ?? 0);
        $customersCount = User::query()->where('role', 'customer')->count();

        $lowStockVariants = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->whereRaw('(stock_quantity - reserved_quantity) <= 10')
            ->orderByRaw('(stock_quantity - reserved_quantity) asc')
            ->limit(12)
            ->get()
            ->map(fn (ProductVariant $v) => [
                'id' => $v->id,
                'sku' => $v->sku,
                'productName' => $v->product->name,
                'flavor' => $v->flavor,
                'nicotineMg' => $v->nicotine_mg,
                'priceCop' => $v->price_cop,
                'stockQuantity' => $v->stock_quantity,
            ])
            ->values()
            ->all();

        $recentOrders = Order::query()
            ->with(['items', 'user'])
            ->orderByDesc('created_at')
            ->limit(15)
            ->get()
            ->map(fn (Order $o) => OrderData::fromModel($o))
            ->values()
            ->all();

        $shippingRates = $this->shippingRateService->listAllForAdmin()->values()->all();

        $coupons = Coupon::query()
            ->orderByDesc('is_active')
            ->orderByDesc('id')
            ->limit(100)
            ->get()
            ->map(fn (Coupon $c) => CouponData::fromModel($c))
            ->values()
            ->all();

        $giftRules = GiftRule::query()
            ->with('giftVariant.product')
            ->orderBy('min_order_cop')
            ->limit(50)
            ->get()
            ->map(fn (GiftRule $g) => GiftRuleData::fromModel($g))
            ->values()
            ->all();

        $allVariants = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->orderBy('product_id')
            ->limit(250)
            ->get()
            ->map(fn (ProductVariant $v) => [
                'id' => $v->id,
                'label' => "{$v->product->name} — {$v->flavor} ({$v->nicotine_mg}mg)",
                'sku' => $v->sku,
                'priceCop' => $v->price_cop,
                'stockQuantity' => $v->stock_quantity,
            ])
            ->values()
            ->all();

        $adminProducts = Product::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'image_path', 'gallery_paths'])
            ->map(fn (Product $p): array => [
                'id' => $p->id,
                'name' => $p->name,
                'slug' => $p->slug,
                'imagePath' => $p->image_path,
                'galleryPaths' => $p->gallery_paths ?: [$p->image_path],
            ])
            ->values()
            ->all();

        $productsCount = count($adminProducts);

        return [
            'metrics' => [
                'totalRevenueCop' => $totalRevenueCop,
                'ordersCount' => $ordersCount,
                'pendingOrdersCount' => $pendingOrdersCount,
                'customersCount' => $customersCount,
                'productsCount' => $productsCount,
            ],
            'lowStockVariants' => $lowStockVariants,
            'recentOrders' => $recentOrders,
            'shippingRates' => $shippingRates,
            'coupons' => $coupons,
            'giftRules' => $giftRules,
            'allVariants' => $allVariants,
            'adminProducts' => $adminProducts,
        ];
    }
}
