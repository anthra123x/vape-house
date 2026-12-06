<?php

namespace App\Http\Controllers\Checkout;

use App\Domains\Cart\Services\CartService;
use App\Domains\Identity\Services\AddressBookService;
use App\Domains\Orders\Actions\PlaceOrderAction;
use App\Domains\Orders\Models\Order;
use App\Domains\Orders\Services\OrderLifecycleService;
use App\Domains\Orders\Services\OrderService;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Domains\Promotions\Services\PromotionEngineService;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shipping\Services\ShippingRateService;
use App\Http\Controllers\Controller;
use App\Http\Requests\Checkout\PlaceOrderRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class CheckoutController extends Controller
{
    public function index(
        Request $request,
        CartService $cartService,
        AddressBookService $addressBook,
        ShippingRateService $shippingRates,
        PromotionEngineService $promotionEngine,
        PaymentGatewayInterface $gateway,
        OrderLifecycleService $orderLifecycle,
    ): Response|RedirectResponse {
        $orderLifecycle->expirePendingOrdersIfDue();

        $cart = $cartService->getCartData($request);
        if ($cart->itemsCount === 0) {
            return redirect()->route('catalog.index')->with('error', 'Tu carrito está vacío. Agrega un producto primero.');
        }

        $user = $request->user();
        $addresses = $addressBook->listForUser($user);
        $defaultAddress = $addresses->firstWhere('isDefault', true);

        $afterDiscount = max(0, $cart->subtotalCop - $cart->discountCop);
        $targetDepartment = $request->string('department')->toString() ?: ($defaultAddress?->department ?: 'Bogotá D.C.');
        $targetCity = $request->string('city')->toString() ?: ($defaultAddress?->city ?: 'Bogotá');
        $quotes = $shippingRates->quoteAvailableRates(
            $afterDiscount,
            $cart->freeShippingFromCoupon,
            $targetDepartment,
            $targetCity,
        )->values()->all();

        $maxRedeemablePoints = $promotionEngine->calculateMaxRedeemablePoints($user, $afterDiscount);

        $paymentMethods = array_map(fn (PaymentMethod $m) => [
            'value' => $m->value,
            'label' => $m->label(),
            'enabled' => $gateway->supportsMethod($m),
        ], PaymentMethod::cases());

        $defaultPaymentMethod = collect($paymentMethods)->firstWhere('enabled', true)['value']
            ?? PaymentMethod::Contraentrega->value;

        return Inertia::render('checkout/index', [
            'addresses' => $addresses->values()->all(),
            'shippingQuotes' => $quotes,
            'maxRedeemablePoints' => $maxRedeemablePoints,
            'idempotencyKey' => (string) Str::uuid(),
            'paymentMethods' => $paymentMethods,
            'defaultPaymentMethod' => $defaultPaymentMethod,
            'userDocumentType' => $user->document_type ?: 'CC',
            'userDocumentId' => $user->document_id ?? '',
            'userBirthDate' => $user->birth_date?->toDateString() ?? $request->session()->get('age_verified_birth_date', ''),
        ]);
    }

    public function store(PlaceOrderRequest $request, PlaceOrderAction $placeOrder): RedirectResponse
    {
        $order = $placeOrder->execute($request, $request->user(), $request->toDto());

        return redirect()->route('checkout.order', $order->id)
            ->with('success', "Orden {$order->orderNumber} creada con éxito.");
    }

    public function showOrder(
        Request $request,
        Order $order,
        OrderService $orderService,
        PaymentGatewayInterface $gateway,
    ): Response {
        $orderDto = $orderService->getForUser($request->user(), $order);
        $paymentInfo = $gateway->initiate($order);

        return Inertia::render('checkout/order', [
            'order' => $orderDto,
            'paymentInfo' => $paymentInfo,
            'canConfirmSandboxPayment' => ! app()->environment('production')
                && (bool) config('services.payments.allow_sandbox_confirmation', false),
        ]);
    }

    public function confirmSimulatedPayment(Request $request, Order $order, OrderService $orderService): RedirectResponse
    {
        abort_unless(
            (bool) config('services.payments.allow_sandbox_confirmation', false) && ! app()->environment('production'),
            403,
            'La confirmación simulada solo está habilitada en entornos sandbox.'
        );

        abort_unless($order->user_id === $request->user()->id || $request->user()->isAdmin(), 403);

        $orderService->confirmPayment($order, $request->user());

        return back()->with('success', 'Pago confirmado. ¡Ya sumaste tus puntos VAPRZ!');
    }
}
