<?php

namespace App\Http\Controllers\Storefront;

use App\Domains\Cart\Models\CartItem;
use App\Domains\Cart\Services\CartService;
use App\Domains\Orders\Services\OrderLifecycleService;
use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\AddToCartRequest;
use App\Http\Requests\Storefront\ApplyCouponRequest;
use App\Http\Requests\Storefront\UpdateCartItemRequest;
use App\Http\Support\StorefrontStateCookies;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class CartController extends Controller
{
    public function __construct(
        private readonly CartService $cartService,
    ) {}

    public function add(AddToCartRequest $request, OrderLifecycleService $orderLifecycle): RedirectResponse
    {
        $orderLifecycle->expirePendingOrdersIfDue();

        $this->cartService->addItem(
            $request,
            (int) $request->validated('variant_id'),
            (int) $request->validated('quantity'),
        );
        StorefrontStateCookies::markCartActive($request);

        return back()->with('success', 'Agregado al carrito.');
    }

    public function update(UpdateCartItemRequest $request, CartItem $cartItem): RedirectResponse
    {
        $this->cartService->updateItemQuantity(
            $request,
            $cartItem,
            (int) $request->validated('quantity'),
        );
        StorefrontStateCookies::markCartActive($request);

        return back();
    }

    public function remove(Request $request, CartItem $cartItem): RedirectResponse
    {
        $this->cartService->removeItem($request, $cartItem);

        return back()->with('success', 'Producto eliminado del carrito.');
    }

    public function applyCoupon(ApplyCouponRequest $request): RedirectResponse
    {
        $this->cartService->applyCoupon($request, (string) $request->validated('code'));
        StorefrontStateCookies::markCartActive($request);

        return back()->with('success', 'Cupón aplicado.');
    }

    public function removeCoupon(Request $request): RedirectResponse
    {
        $this->cartService->removeCoupon($request);

        return back()->with('success', 'Cupón removido.');
    }
}
