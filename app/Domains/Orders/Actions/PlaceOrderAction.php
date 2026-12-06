<?php

namespace App\Domains\Orders\Actions;

use App\Domains\Cart\Models\Cart;
use App\Domains\Cart\Services\CartService;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Identity\Actions\VerifyUserAgeAction;
use App\Domains\Identity\DTOs\UpsertAddressData;
use App\Domains\Identity\Services\AddressBookService;
use App\Domains\Inventory\Services\InventoryService;
use App\Domains\Orders\DTOs\OrderData;
use App\Domains\Orders\DTOs\PlaceOrderInputData;
use App\Domains\Orders\Models\Order;
use App\Domains\Orders\Models\OrderItem;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Domains\Promotions\Models\Coupon;
use App\Domains\Promotions\Models\CouponRedemption;
use App\Domains\Promotions\Models\LoyaltyTransaction;
use App\Domains\Promotions\Services\PromotionEngineService;
use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;
use App\Domains\Shared\Exceptions\DomainException;
use App\Domains\Shared\Support\MoneyCop;
use App\Domains\Shared\Support\StorefrontCache;
use App\Domains\Shipping\Services\ShippingRateService;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class PlaceOrderAction
{
    public function __construct(
        private readonly CartService $cartService,
        private readonly PromotionEngineService $promotionEngine,
        private readonly ShippingRateService $shippingRateService,
        private readonly InventoryService $inventoryService,
        private readonly VerifyUserAgeAction $verifyUserAge,
        private readonly AddressBookService $addressBookService,
        private readonly PaymentGatewayInterface $paymentGateway,
    ) {}

    public function execute(Request $request, User $user, PlaceOrderInputData $input): OrderData
    {
        if (! $this->paymentGateway->canInitiateMethod($input->paymentMethod)) {
            throw new DomainException(
                'Este medio de pago en línea no tiene credenciales productivas activas. Selecciona pago contraentrega.',
                'payment_method',
                422
            );
        }

        $existing = Order::query()
            ->with('items', 'user')
            ->where('user_id', $user->id)
            ->where('idempotency_key', $input->idempotencyKey)
            ->first();

        if ($existing) {
            return OrderData::fromModel($existing);
        }

        if (! $user->isAgeVerified() || ($input->birthDate !== null && trim($input->birthDate) !== '')) {
            if (! $input->birthDate) {
                throw new DomainException('Debes confirmar tu fecha de nacimiento (18+) para finalizar la compra.', 'birth_date', 422);
            }
            $user = $this->verifyUserAge->execute($user, $input->birthDate);
        }

        $cart = $this->cartService->findExistingCart($request);
        if (! $cart || ! $cart->items()->exists()) {
            throw new DomainException('Tu carrito está vacío.', 'cart', 422);
        }

        $order = DB::transaction(function () use ($user, $cart, $input): Order {
            /** @var User $lockedUser */
            $lockedUser = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            // Re-check idempotency inside the user row lock to absorb simultaneous duplicate submissions.
            $existingInsideLock = Order::query()
                ->where('user_id', $lockedUser->id)
                ->where('idempotency_key', $input->idempotencyKey)
                ->first();

            if ($existingInsideLock) {
                return $existingInsideLock;
            }

            /** @var Cart $lockedCart */
            $lockedCart = Cart::query()
                ->with(['items.variant.product', 'coupon'])
                ->whereKey($cart->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedCart->items->isEmpty()) {
                throw new DomainException('Tu carrito está vacío.', 'cart', 422);
            }

            $subtotalCop = 0;
            $requestedLines = [];

            foreach ($lockedCart->items as $item) {
                $variant = $item->variant;
                if (! $variant || ! $variant->is_active || ! $variant->product->is_active) {
                    throw new DomainException('Uno de los productos del carrito ya no está disponible.', 'cart', 422);
                }

                $subtotalCop += $variant->price_cop * $item->quantity;
                $requestedLines[] = [
                    'variant_id' => $variant->id,
                    'quantity' => $item->quantity,
                    'is_gift' => false,
                ];
            }

            $discountCop = 0;
            $freeShippingFromCoupon = false;
            $couponCode = null;
            $lockedCoupon = null;

            if ($lockedCart->coupon_id) {
                $lockedCoupon = Coupon::query()
                    ->whereKey($lockedCart->coupon_id)
                    ->lockForUpdate()
                    ->first();

                if ($lockedCoupon) {
                    $usable = $this->promotionEngine->findUsableCoupon(
                        $lockedCoupon->code,
                        $subtotalCop,
                        $lockedUser,
                        throwOnInvalid: true
                    );

                    if ($usable) {
                        $eval = $this->promotionEngine->evaluateCoupon($usable, $subtotalCop);
                        $discountCop = $eval->discountCop;
                        $freeShippingFromCoupon = $eval->freeShipping;
                        $couponCode = $eval->code;
                    }
                }
            }

            $afterDiscount = max(0, $subtotalCop - $discountCop);
            $shippingQuote = $this->shippingRateService->resolveSelectedQuote(
                $input->shippingRateId,
                $afterDiscount,
                $freeShippingFromCoupon,
                $input->department,
                $input->city,
            );

            $giftProgress = $this->promotionEngine->evaluateGifts($afterDiscount, $lockedUser);
            foreach ($giftProgress->unlockedGifts as $gift) {
                $requestedLines[] = [
                    'variant_id' => $gift->giftProductVariantId,
                    'quantity' => 1,
                    'is_gift' => true,
                ];
            }

            $orderBeforePoints = $afterDiscount + $shippingQuote->effectiveCostCop;
            $maxRedeemable = $this->promotionEngine->calculateMaxRedeemablePoints($lockedUser, $afterDiscount);
            $pointsRedeemed = min(max(0, $input->pointsToRedeem), $maxRedeemable);
            $pointValueCop = max(1, (int) config('store.loyalty.point_value_cop', 50));
            $pointsDiscountCop = $pointsRedeemed * $pointValueCop;

            $totalCop = max(0, $orderBeforePoints - $pointsDiscountCop);
            $taxableGoodsCop = max(0, $afterDiscount - $pointsDiscountCop);
            $taxBreakdown = MoneyCop::splitIncludedIva($taxableGoodsCop);
            $pointsEarned = $this->promotionEngine->calculateEarnablePoints(max(0, $totalCop - $shippingQuote->effectiveCostCop));

            $resolvedDocId = $input->documentId !== null && trim($input->documentId) !== ''
                ? strtoupper(trim($input->documentId))
                : $lockedUser->document_id;
            $resolvedDocType = strtoupper(trim($input->documentType ?: ($lockedUser->document_type ?: 'CC')));

            if ($resolvedDocId !== null && ($lockedUser->document_id !== $resolvedDocId || $lockedUser->document_type !== $resolvedDocType || $lockedUser->privacy_accepted_at === null)) {
                $lockedUser->forceFill([
                    'document_type' => $resolvedDocType,
                    'document_id' => $resolvedDocId,
                    'privacy_accepted_at' => $lockedUser->privacy_accepted_at ?? now(),
                ])->save();
            }

            $initialStatus = $input->paymentMethod === PaymentMethod::Contraentrega
                ? OrderStatus::Preparing
                : OrderStatus::PendingPayment;

            $order = Order::create([
                'order_number' => 'VPR-'.now()->format('Ymd').'-'.strtoupper(Str::random(5)),
                'user_id' => $lockedUser->id,
                'idempotency_key' => $input->idempotencyKey,
                'status' => $initialStatus,
                'payment_method' => $input->paymentMethod,
                'payment_status' => PaymentStatus::Pending,
                'subtotal_cop' => $subtotalCop,
                'discount_cop' => $discountCop,
                'shipping_cop' => $shippingQuote->effectiveCostCop,
                'tax_rate_percent' => $taxBreakdown['rate'],
                'tax_cop' => $taxBreakdown['ivaCop'],
                'points_redeemed' => $pointsRedeemed,
                'points_discount_cop' => $pointsDiscountCop,
                'points_earned' => $pointsEarned,
                'total_cop' => $totalCop,
                'coupon_code' => $couponCode,
                'shipping_rate_id' => $shippingQuote->rateId,
                'shipping_carrier' => $shippingQuote->carrierName,
                'shipping_zone' => $shippingQuote->zoneName,
                'shipping_address_snapshot' => [
                    'recipient_name' => $input->recipientName,
                    'phone' => $input->phone,
                    'document_type' => $resolvedDocType,
                    'document_id' => $resolvedDocId,
                    'department' => $input->department,
                    'city' => $input->city,
                    'address_line' => $input->addressLine,
                    'neighborhood' => $input->neighborhood,
                    'requires_id_verification' => '1',
                ],
                'document_type' => $resolvedDocType,
                'document_id' => $resolvedDocId,
                'age_verified_at' => $lockedUser->age_verified_at ?? now(),
                'legal_accepted_at' => now(),
                'notes' => $input->notes,
            ]);

            $lockedVariants = $this->inventoryService->lockAndDeduct($requestedLines, $order, $lockedUser);

            foreach ($requestedLines as $line) {
                /** @var ProductVariant $variant */
                $variant = $lockedVariants->get($line['variant_id']);
                $isGift = (bool) ($line['is_gift'] ?? false);
                $unitPrice = $isGift ? 0 : $variant->price_cop;

                OrderItem::create([
                    'order_id' => $order->id,
                    'product_id' => $variant->product_id,
                    'product_variant_id' => $variant->id,
                    'product_name' => $variant->product->name,
                    'variant_label' => $variant->label(),
                    'sku' => $variant->sku,
                    'unit_price_cop' => $unitPrice,
                    'quantity' => $line['quantity'],
                    'line_total_cop' => $unitPrice * $line['quantity'],
                    'is_gift' => $isGift,
                ]);
            }

            if ($lockedCoupon && $couponCode !== null) {
                $lockedCoupon->increment('uses_count');

                CouponRedemption::create([
                    'coupon_id' => $lockedCoupon->id,
                    'user_id' => $lockedUser->id,
                    'order_id' => $order->id,
                    'discount_cop' => $discountCop,
                ]);
            }

            if ($pointsRedeemed > 0) {
                $lockedUser->decrement('loyalty_points', $pointsRedeemed);

                LoyaltyTransaction::create([
                    'user_id' => $lockedUser->id,
                    'order_id' => $order->id,
                    'points_delta' => -$pointsRedeemed,
                    'description' => "Redención en orden {$order->order_number}",
                ]);
            }

            $lockedCart->items()->delete();
            $lockedCart->update(['coupon_id' => null]);

            return $order;
        });

        CartService::flushMemory();
        StorefrontCache::invalidateMany(['catalog', 'promotions', 'admin']);

        if ($input->saveAddress) {
            try {
                $alreadyExists = $user->addresses()
                    ->where('address_line', $input->addressLine)
                    ->where('city', $input->city)
                    ->exists();

                if (! $alreadyExists) {
                    $this->addressBookService->create($user, new UpsertAddressData(
                        label: $input->addressLabel ?: 'Envío',
                        recipientName: $input->recipientName,
                        phone: $input->phone,
                        department: $input->department,
                        city: $input->city,
                        addressLine: $input->addressLine,
                        neighborhood: $input->neighborhood,
                        notes: $input->notes,
                        isDefault: true,
                    ));
                }
            } catch (Throwable $e) {
                Log::warning('Unable to save checkout address after order commit', [
                    'user_id' => $user->id,
                    'order_id' => $order->id,
                    'exception' => $e::class,
                    'message' => $e->getMessage(),
                ]);
            }
        }

        return OrderData::fromModel($order->load(['items', 'user']));
    }
}
