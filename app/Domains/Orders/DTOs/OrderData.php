<?php

namespace App\Domains\Orders\DTOs;

use App\Domains\Orders\Models\Order;
use App\Domains\Orders\Models\OrderItem;
use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;
use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class OrderData extends Data
{
    /**
     * @param  array<string, string|null>  $shippingAddressSnapshot
     * @param  array<int, OrderItemData>  $items
     */
    public function __construct(
        public int $id,
        public string $orderNumber,
        public string $customerName,
        public string $customerEmail,
        public OrderStatus $status,
        public string $statusLabel,
        public PaymentMethod $paymentMethod,
        public string $paymentMethodLabel,
        public PaymentStatus $paymentStatus,
        public int $subtotalCop,
        public int $discountCop,
        public int $shippingCop,
        public int $taxRatePercent,
        public int $taxCop,
        public int $pointsRedeemed,
        public int $pointsDiscountCop,
        public int $pointsEarned,
        public int $totalCop,
        public ?string $couponCode,
        public string $shippingCarrier,
        public string $shippingZone,
        public array $shippingAddressSnapshot,
        public ?string $trackingCode,
        public ?string $documentType,
        public ?string $documentId,
        public ?string $notes,
        public string $createdAt,
        public ?string $paidAt,
        #[DataCollectionOf(OrderItemData::class)]
        public array $items,
        public ?string $cancelledAt = null,
        public ?string $cancellationReason = null,
    ) {}

    public static function fromModel(Order $order): self
    {
        $order->loadMissing(['items', 'user']);

        return new self(
            id: $order->id,
            orderNumber: $order->order_number,
            customerName: $order->user->name,
            customerEmail: $order->user->email,
            status: $order->status,
            statusLabel: $order->status->label(),
            paymentMethod: $order->payment_method,
            paymentMethodLabel: $order->payment_method->label(),
            paymentStatus: $order->payment_status,
            subtotalCop: $order->subtotal_cop,
            discountCop: $order->discount_cop,
            shippingCop: $order->shipping_cop,
            taxRatePercent: $order->tax_rate_percent ?? 19,
            taxCop: $order->tax_cop ?? 0,
            pointsRedeemed: $order->points_redeemed,
            pointsDiscountCop: $order->points_discount_cop,
            pointsEarned: $order->points_earned,
            totalCop: $order->total_cop,
            couponCode: $order->coupon_code,
            shippingCarrier: $order->shipping_carrier,
            shippingZone: $order->shipping_zone,
            shippingAddressSnapshot: $order->shipping_address_snapshot,
            trackingCode: $order->tracking_code,
            documentType: $order->document_type,
            documentId: $order->document_id,
            notes: $order->notes,
            createdAt: $order->created_at->toIso8601String(),
            paidAt: $order->paid_at?->toIso8601String(),
            items: $order->items
                ->map(fn (OrderItem $item) => OrderItemData::fromModel($item))
                ->values()
                ->all(),
            cancelledAt: $order->cancelled_at?->toIso8601String(),
            cancellationReason: $order->cancellation_reason,
        );
    }
}
