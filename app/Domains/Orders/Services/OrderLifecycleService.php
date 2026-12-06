<?php

namespace App\Domains\Orders\Services;

use App\Domains\Inventory\Services\InventoryService;
use App\Domains\Orders\DTOs\OrderData;
use App\Domains\Orders\Models\Order;
use App\Domains\Payments\Models\PaymentWebhookEvent;
use App\Domains\Promotions\Models\Coupon;
use App\Domains\Promotions\Models\CouponRedemption;
use App\Domains\Promotions\Models\LoyaltyTransaction;
use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;
use App\Domains\Shared\Exceptions\DomainException;
use App\Domains\Shared\Support\StorefrontCache;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Single authoritative entry point for all order state transitions, payment
 * confirmations, compensatory cancellations, and pending-payment expirations.
 */
class OrderLifecycleService
{
    /**
     * Strict forward-only state machine; delivered and cancelled are terminal.
     *
     * @var array<string, array<int, string>>
     */
    private const ALLOWED_TRANSITIONS = [
        OrderStatus::PendingPayment->value => [
            OrderStatus::Paid->value,
            OrderStatus::Cancelled->value,
        ],
        OrderStatus::Paid->value => [
            OrderStatus::Preparing->value,
            OrderStatus::Shipped->value,
            OrderStatus::Delivered->value,
            OrderStatus::Cancelled->value,
        ],
        OrderStatus::Preparing->value => [
            OrderStatus::Shipped->value,
            OrderStatus::Delivered->value,
            OrderStatus::Cancelled->value,
        ],
        OrderStatus::Shipped->value => [
            OrderStatus::Delivered->value,
            OrderStatus::Cancelled->value,
        ],
        OrderStatus::Delivered->value => [],
        OrderStatus::Cancelled->value => [],
    ];

    public function __construct(
        private readonly InventoryService $inventoryService,
    ) {}

    public function assertTransitionAllowed(OrderStatus $from, OrderStatus $to): void
    {
        if ($from === $to) {
            return;
        }

        $allowed = self::ALLOWED_TRANSITIONS[$from->value];
        if (in_array($to->value, $allowed, true)) {
            return;
        }

        if ($from === OrderStatus::Cancelled) {
            throw new DomainException(
                'No se puede reactivar una orden cancelada porque su inventario y beneficios ya fueron revertidos.',
                'status',
                422
            );
        }

        if ($from === OrderStatus::Delivered && $to === OrderStatus::Cancelled) {
            throw new DomainException(
                'No se puede cancelar una orden que ya fue entregada.',
                'status',
                422
            );
        }

        throw new DomainException(
            "Transición de estado no permitida: {$from->label()} → {$to->label()}.",
            'status',
            422
        );
    }

    public function transitionStatus(
        Order $order,
        OrderStatus $targetStatus,
        ?string $trackingCode,
        User $actor,
        ?string $cancellationReason = null,
    ): OrderData {
        /** @var array{dto: OrderData, domains: array<int, string>} $outcome */
        $outcome = DB::transaction(function () use ($order, $targetStatus, $trackingCode, $actor, $cancellationReason): array {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::query()
                ->with(['items', 'user'])
                ->whereKey($order->id)
                ->lockForUpdate()
                ->firstOrFail();

            $normalizedTracking = $trackingCode !== null && trim($trackingCode) !== ''
                ? trim($trackingCode)
                : $lockedOrder->tracking_code;

            if ($lockedOrder->status === $targetStatus) {
                if ($normalizedTracking !== $lockedOrder->tracking_code) {
                    $lockedOrder->update(['tracking_code' => $normalizedTracking]);
                }

                return [
                    'dto' => OrderData::fromModel($lockedOrder->refresh()->load(['items', 'user'])),
                    'domains' => $normalizedTracking !== $lockedOrder->tracking_code ? ['admin'] : [],
                ];
            }

            $this->assertTransitionAllowed($lockedOrder->status, $targetStatus);

            if ($targetStatus === OrderStatus::Cancelled) {
                if ($normalizedTracking !== $lockedOrder->tracking_code) {
                    $lockedOrder->update(['tracking_code' => $normalizedTracking]);
                }

                $cancelled = $this->cancelLockedOrder(
                    $lockedOrder,
                    $actor,
                    $cancellationReason ?: "Cancelación orden {$lockedOrder->order_number}",
                );

                return [
                    'dto' => OrderData::fromModel($cancelled),
                    'domains' => ['catalog', 'promotions', 'admin'],
                ];
            }

            $lockedOrder->update([
                'status' => $targetStatus,
                'tracking_code' => $normalizedTracking,
            ]);

            if ($targetStatus === OrderStatus::Paid || $targetStatus === OrderStatus::Delivered) {
                if ($lockedOrder->payment_status !== PaymentStatus::Approved) {
                    return [
                        'dto' => $this->markOrderPaidLocked($lockedOrder),
                        'domains' => ['admin'],
                    ];
                }
            }

            return [
                'dto' => OrderData::fromModel($lockedOrder->refresh()->load(['items', 'user'])),
                'domains' => ['admin'],
            ];
        });

        if ($outcome['domains'] !== []) {
            StorefrontCache::invalidateMany($outcome['domains']);
        }

        return $outcome['dto'];
    }

    public function confirmPayment(Order $order, User $actor): OrderData
    {
        $updated = DB::transaction(function () use ($order): OrderData {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::query()
                ->with(['items', 'user'])
                ->whereKey($order->id)
                ->lockForUpdate()
                ->firstOrFail();

            return $this->markOrderPaidLocked($lockedOrder);
        });

        StorefrontCache::invalidateMany(['admin']);

        return $updated;
    }

    /**
     * @param  array<string, mixed>  $rawPayload
     */
    public function processPaymentWebhook(
        string $orderNumber,
        string $payloadHash,
        string $status = 'approved',
        ?int $amountCop = null,
        ?string $currency = null,
        ?string $providerEventId = null,
        array $rawPayload = [],
        string $provider = 'simulated_colombia',
    ): string {
        /** @var array{outcome: string, domains: array<int, string>} $result */
        $result = DB::transaction(function () use (
            $orderNumber,
            $payloadHash,
            $status,
            $amountCop,
            $currency,
            $providerEventId,
            $rawPayload,
            $provider,
        ): array {
            $dupQuery = PaymentWebhookEvent::query()->where('provider', $provider);
            if ($dupQuery->clone()->where('payload_hash', $payloadHash)->exists()) {
                return ['outcome' => 'duplicate', 'domains' => []];
            }

            if ($providerEventId !== null && $providerEventId !== ''
                && PaymentWebhookEvent::query()->where('provider', $provider)->where('provider_event_id', $providerEventId)->exists()) {
                return ['outcome' => 'duplicate', 'domains' => []];
            }

            /** @var Order|null $lockedOrder */
            $lockedOrder = Order::query()
                ->with(['items', 'user'])
                ->where('order_number', $orderNumber)
                ->lockForUpdate()
                ->first();

            if (! $lockedOrder) {
                return ['outcome' => 'not_found', 'domains' => []];
            }

            if ($lockedOrder->payment_method === PaymentMethod::Contraentrega) {
                throw new DomainException('Las órdenes contraentrega no aceptan confirmación por pasarela.', 'payment_method', 422);
            }

            if ($currency !== null && strtoupper(trim($currency)) !== strtoupper((string) config('store.currency', 'COP'))) {
                throw new DomainException('La moneda del evento no coincide con COP.', 'currency', 422);
            }

            if ($amountCop !== null && $amountCop !== $lockedOrder->total_cop) {
                throw new DomainException('El monto reportado por la pasarela no coincide con el total de la orden.', 'amount_cop', 422);
            }

            try {
                PaymentWebhookEvent::create([
                    'provider' => $provider,
                    'order_number' => $lockedOrder->order_number,
                    'provider_event_id' => $providerEventId ?: null,
                    'payload_hash' => $payloadHash,
                    'status' => $status,
                    'payload' => $rawPayload !== [] ? $rawPayload : null,
                    'processed_at' => now(),
                ]);
            } catch (UniqueConstraintViolationException) {
                return ['outcome' => 'duplicate', 'domains' => []];
            }

            if ($status === 'approved') {
                $this->markOrderPaidLocked($lockedOrder);

                return ['outcome' => 'processed', 'domains' => ['admin']];
            }

            if (in_array($status, ['declined', 'voided'], true) && $lockedOrder->status === OrderStatus::PendingPayment) {
                $this->cancelLockedOrder(
                    $lockedOrder,
                    null,
                    "Pago {$status} reportado por pasarela",
                    PaymentStatus::Rejected,
                );

                return ['outcome' => 'processed', 'domains' => ['catalog', 'promotions', 'admin']];
            }

            return ['outcome' => 'processed', 'domains' => []];
        });

        if ($result['domains'] !== []) {
            StorefrontCache::invalidateMany($result['domains']);
        }

        return $result['outcome'];
    }

    /**
     * Opportunistic cooldown-guarded sweep so pending_payment inventory is freed during active
     * traffic without polling idle serverless/Neon databases in a 24/7 background loop.
     */
    public function expirePendingOrdersIfDue(int $cooldownSeconds = 300): int
    {
        if (! Cache::add('orders:expire_sweep_cooldown', 1, max(30, $cooldownSeconds))) {
            return 0;
        }

        return $this->expirePendingOrders();
    }

    public function expirePendingOrders(?int $olderThanMinutes = null): int
    {
        $minutes = max(1, $olderThanMinutes ?? (int) config('store.orders.pending_expiration_minutes', 60));
        $cutoff = now()->subMinutes($minutes);

        $candidateIds = Order::query()
            ->where('status', OrderStatus::PendingPayment)
            ->where('created_at', '<=', $cutoff)
            ->orderBy('id')
            ->pluck('id');

        $expiredCount = 0;

        foreach ($candidateIds as $orderId) {
            $didExpire = DB::transaction(function () use ($orderId, $minutes): bool {
                /** @var Order|null $lockedOrder */
                $lockedOrder = Order::query()
                    ->with(['items', 'user'])
                    ->whereKey($orderId)
                    ->lockForUpdate()
                    ->first();

                if (! $lockedOrder || $lockedOrder->status !== OrderStatus::PendingPayment) {
                    return false;
                }

                $this->cancelLockedOrder(
                    $lockedOrder,
                    null,
                    "Expiración automática tras {$minutes} min sin confirmación de pago",
                    PaymentStatus::Rejected,
                );

                return true;
            });

            if ($didExpire) {
                $expiredCount++;
            }
        }

        if ($expiredCount > 0) {
            StorefrontCache::invalidateMany(['catalog', 'promotions', 'admin']);
        }

        return $expiredCount;
    }

    private function markOrderPaidLocked(Order $lockedOrder): OrderData
    {
        if ($lockedOrder->status === OrderStatus::Cancelled) {
            throw new DomainException('No se puede confirmar pago sobre una orden cancelada.', 'order', 422);
        }

        if ($lockedOrder->payment_status === PaymentStatus::Approved) {
            return OrderData::fromModel($lockedOrder);
        }

        $nextStatus = $lockedOrder->status === OrderStatus::PendingPayment
            ? OrderStatus::Paid
            : $lockedOrder->status;

        $lockedOrder->update([
            'payment_status' => PaymentStatus::Approved,
            'status' => $nextStatus,
            'paid_at' => $lockedOrder->paid_at ?? now(),
        ]);

        /** @var User $customer */
        $customer = User::query()->whereKey($lockedOrder->user_id)->lockForUpdate()->firstOrFail();
        $customer->increment('lifetime_spent_cop', $lockedOrder->total_cop);

        if ($lockedOrder->points_earned > 0) {
            $customer->increment('loyalty_points', $lockedOrder->points_earned);

            LoyaltyTransaction::create([
                'user_id' => $customer->id,
                'order_id' => $lockedOrder->id,
                'points_delta' => $lockedOrder->points_earned,
                'description' => "Puntos ganados por orden {$lockedOrder->order_number}",
            ]);
        }

        return OrderData::fromModel($lockedOrder->refresh()->load(['items', 'user']));
    }

    /**
     * Lock ordering matches PlaceOrderAction (User -> Coupon -> ProductVariant ascending)
     * to prevent cross-transaction deadlocks.
     */
    private function cancelLockedOrder(
        Order $lockedOrder,
        ?User $actor,
        string $reason,
        ?PaymentStatus $unpaidStatus = null,
    ): Order {
        $wasApproved = $lockedOrder->payment_status === PaymentStatus::Approved;

        /** @var User $customer */
        $customer = User::query()->whereKey($lockedOrder->user_id)->lockForUpdate()->firstOrFail();

        $redemptions = CouponRedemption::query()
            ->where('order_id', $lockedOrder->id)
            ->orderBy('coupon_id')
            ->lockForUpdate()
            ->get();

        foreach ($redemptions as $redemption) {
            $coupon = Coupon::query()->whereKey($redemption->coupon_id)->lockForUpdate()->first();
            if ($coupon && $coupon->uses_count > 0) {
                $coupon->decrement('uses_count');
            }
            $redemption->delete();
        }

        $currentPoints = max(0, (int) $customer->loyalty_points);
        $refundedRedeemed = max(0, (int) $lockedOrder->points_redeemed);
        $earnedToClawback = $wasApproved ? max(0, (int) $lockedOrder->points_earned) : 0;

        $balanceAfterRedeemedRestore = $currentPoints + $refundedRedeemed;
        $finalPointsBalance = max(0, $balanceAfterRedeemedRestore - $earnedToClawback);
        $actualClawedBack = $balanceAfterRedeemedRestore - $finalPointsBalance;

        if ($wasApproved) {
            $customer->lifetime_spent_cop = max(0, (int) $customer->lifetime_spent_cop - $lockedOrder->total_cop);
        }

        if ($finalPointsBalance !== $currentPoints || $wasApproved) {
            $customer->forceFill([
                'loyalty_points' => $finalPointsBalance,
                'lifetime_spent_cop' => $customer->lifetime_spent_cop,
            ])->save();
        }

        if ($refundedRedeemed > 0) {
            LoyaltyTransaction::create([
                'user_id' => $customer->id,
                'order_id' => $lockedOrder->id,
                'points_delta' => $refundedRedeemed,
                'description' => "Reintegro puntos redimidos por cancelación {$lockedOrder->order_number}",
            ]);
        }

        if ($actualClawedBack > 0) {
            LoyaltyTransaction::create([
                'user_id' => $customer->id,
                'order_id' => $lockedOrder->id,
                'points_delta' => -$actualClawedBack,
                'description' => "Reversión puntos ganados por cancelación {$lockedOrder->order_number}",
            ]);
        }

        $this->inventoryService->restockOrder($lockedOrder, $actor, $reason);

        $lockedOrder->update([
            'status' => OrderStatus::Cancelled,
            'payment_status' => $wasApproved ? PaymentStatus::Refunded : ($unpaidStatus ?? PaymentStatus::Rejected),
            'cancelled_at' => now(),
            'cancellation_reason' => Str::limit(trim($reason), 160, ''),
        ]);

        return $lockedOrder->refresh()->load(['items', 'user']);
    }
}
