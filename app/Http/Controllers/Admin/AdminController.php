<?php

namespace App\Http\Controllers\Admin;

use App\Domains\Catalog\Actions\CreateProductWithVariantAction;
use App\Domains\Catalog\Actions\UpdateProductGalleryAction;
use App\Domains\Catalog\Models\Product;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Catalog\Services\CatalogService;
use App\Domains\Inventory\Services\InventoryService;
use App\Domains\Orders\Models\Order;
use App\Domains\Orders\Services\AdminDashboardService;
use App\Domains\Orders\Services\OrderLifecycleService;
use App\Domains\Orders\Services\OrderService;
use App\Domains\Promotions\Models\Coupon;
use App\Domains\Promotions\Models\GiftRule;
use App\Domains\Promotions\Services\PromotionAdminService;
use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\ProductType;
use App\Domains\Shipping\Models\ShippingRate;
use App\Domains\Shipping\Services\ShippingRateService;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdjustStockRequest;
use App\Http\Requests\Admin\StoreCouponRequest;
use App\Http\Requests\Admin\StoreGiftRuleRequest;
use App\Http\Requests\Admin\StoreProductRequest;
use App\Http\Requests\Admin\UpdateOrderStatusRequest;
use App\Http\Requests\Admin\UpdateProductGalleryRequest;
use App\Http\Requests\Admin\UpsertShippingRateRequest;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminController extends Controller
{
    public function index(
        AdminDashboardService $dashboard,
        CatalogService $catalogService,
        OrderLifecycleService $orderLifecycle,
    ): Response {
        $orderLifecycle->expirePendingOrdersIfDue();

        return Inertia::render('admin/index', [
            ...$dashboard->getOverviewProps(),
            'brands' => $catalogService->brands(),
            'categories' => $catalogService->categories(),
            'orderStatuses' => array_map(fn (OrderStatus $s) => [
                'value' => $s->value,
                'label' => $s->label(),
            ], OrderStatus::cases()),
            'productTypes' => array_map(fn (ProductType $t) => [
                'value' => $t->value,
                'label' => $t->label(),
            ], ProductType::cases()),
        ]);
    }

    public function updateOrderStatus(
        UpdateOrderStatusRequest $request,
        Order $order,
        OrderService $orderService,
    ): RedirectResponse {
        $orderService->updateStatus(
            $order,
            OrderStatus::from((string) $request->validated('status')),
            $request->validated('tracking_code'),
            $request->user(),
        );

        return back()->with('success', "Orden {$order->order_number} actualizada.");
    }

    public function adjustStock(
        AdjustStockRequest $request,
        ProductVariant $variant,
        InventoryService $inventoryService,
    ): RedirectResponse {
        $inventoryService->adjustStock(
            $variant,
            (int) $request->validated('stock_quantity'),
            $request->user(),
            (string) $request->validated('reason'),
        );

        return back()->with('success', "Stock actualizado para {$variant->sku}.");
    }

    public function storeShippingRate(
        UpsertShippingRateRequest $request,
        ShippingRateService $shippingService,
    ): RedirectResponse {
        $shippingService->create($request->toDto());

        return back()->with('success', 'Tarifa de envío creada.');
    }

    public function updateShippingRate(
        UpsertShippingRateRequest $request,
        ShippingRate $shippingRate,
        ShippingRateService $shippingService,
    ): RedirectResponse {
        $shippingService->update($shippingRate, $request->toDto());

        return back()->with('success', 'Tarifa de envío actualizada.');
    }

    public function storeCoupon(StoreCouponRequest $request, PromotionAdminService $promoAdmin): RedirectResponse
    {
        $promoAdmin->createCoupon($request->validated());

        return back()->with('success', 'Cupón creado.');
    }

    public function toggleCoupon(Coupon $coupon, PromotionAdminService $promoAdmin): RedirectResponse
    {
        $promoAdmin->toggleCoupon($coupon);

        return back()->with('success', 'Estado del cupón actualizado.');
    }

    public function storeGiftRule(StoreGiftRuleRequest $request, PromotionAdminService $promoAdmin): RedirectResponse
    {
        $promoAdmin->createGiftRule($request->validated());

        return back()->with('success', 'Regla de regalo creada.');
    }

    public function toggleGiftRule(GiftRule $giftRule, PromotionAdminService $promoAdmin): RedirectResponse
    {
        $promoAdmin->toggleGiftRule($giftRule);

        return back()->with('success', 'Estado del regalo actualizado.');
    }

    public function storeProduct(
        StoreProductRequest $request,
        CreateProductWithVariantAction $createProduct,
    ): RedirectResponse {
        $createProduct->execute($request->validated(), $request->user());

        return back()->with('success', 'Producto y variante inicial publicados.');
    }

    public function updateProductGallery(
        UpdateProductGalleryRequest $request,
        Product $product,
        UpdateProductGalleryAction $updateGallery,
    ): RedirectResponse {
        $updateGallery->execute($product, $request->validated('gallery_paths'));

        return back()->with('success', "Vistas 360° actualizadas para {$product->name}.");
    }
}
