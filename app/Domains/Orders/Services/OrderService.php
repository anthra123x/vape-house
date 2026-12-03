<?php

namespace App\Domains\Orders\Services;

use App\Domains\Inventory\Services\InventoryService;
use App\Domains\Orders\DTOs\OrderData;
use App\Domains\Orders\Models\Order;
use App\Domains\Payments\Models\PaymentWebhookEvent;
use App\Domains\Promotions\Models\LoyaltyTransaction;
use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;
use App\Domains\Shared\Exceptions\DomainException;
use App\Domains\Shared\Support\StorefrontCache;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class OrderService
{
    public function __construct(
        private readonly InventoryService $inventoryService,
    ) {}

    /**
     * @return Collection<int, OrderData>
     */
    public function listForUser(User $user, int $limit = 50): Collection
    {
        return Order::query()
            ->with(['items', 'user'])
            ->where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->limit($limit)
            ->get()
            ->map(fn (Order $order) => OrderData::fromModel($order));
    }

    public function getForUser(User $user, Order $order): OrderData
    {
        abort_unless($order->user_id === $user->id || $user->isAdmin(), 403);

        return OrderData::fromModel($order->load(['items', 'user']));
    }

    public function confirmPaymentFromWebhook(string $orderNumber, string $payloadHash, string $status = 'approved'): string
    {
        $result = DB::transaction(function () use ($orderNumber, $payloadHash, $status): string {
            if (PaymentWebhookEvent::query()
                ->where('provider', 'simulated_colombia')
                ->where('payload_hash', $payloadHash)
                ->exists()) {
                return 'duplicate';
            }

            /** @var Order|null $lockedOrder */
            $lockedOrder = Order::query()
                ->with(['items', 'user'])
                ->where('order_number', $orderNumber)
                ->lockForUpdate()
                ->first();

            if (! $lockedOrder) {
                return 'not_found';
            }

            if ($lockedOrder->payment_method === PaymentMethod::Contraentrega) {
                throw new DomainException('Las órdenes contraentrega no aceptan confirmación por pasarela.', 'payment_method', 422);
            }

            try {
                PaymentWebhookEvent::create([
                    'provider' => 'simulated_colombia',
                    'order_number' => $lockedOrder->order_number,
                    'payload_hash' => $payloadHash,
                    'status' => $status,
                    'processed_at' => now(),
                ]);
            } catch (UniqueConstraintViolationException) {
                return 'duplicate';
            }

            $this->markOrderPaid($lockedOrder);

            return 'processed';
        });

        if ($result === 'processed') {
            StorefrontCache::invalidate('admin');
        }

        return $result;
    }

    public function confirmPayment(Order $order, User $actor): OrderData
    {
        $order = DB::transaction(function () use ($order): OrderData {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::query()
                ->with(['items', 'user'])
                ->whereKey($order->id)
                ->lockForUpdate()
                ->firstOrFail();

            return $this->markOrderPaid($lockedOrder);
        });

        StorefrontCache::invalidate('admin');

        return $order;
    }

    private function markOrderPaid(Order $lockedOrder): OrderData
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

    public function updateStatus(Order $order, OrderStatus $status, ?string $trackingCode, User $admin): OrderData
    {
        $updated = DB::transaction(function () use ($order, $status, $trackingCode, $admin): OrderData {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::query()
                ->with(['items', 'user'])
                ->whereKey($order->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedOrder->status === OrderStatus::Cancelled && $status !== OrderStatus::Cancelled) {
                throw new DomainException(
                    'No se puede reactivar una orden cancelada porque su inventario ya fue reintegrado.',
                    'status',
                    422
                );
            }

            if ($status === OrderStatus::Cancelled && $lockedOrder->status !== OrderStatus::Cancelled) {
                $this->inventoryService->restockOrder(
                    $lockedOrder,
                    $admin,
                    "Cancelación orden {$lockedOrder->order_number}"
                );
            }

            $lockedOrder->update([
                'status' => $status,
                'tracking_code' => $trackingCode !== null && trim($trackingCode) !== ''
                    ? trim($trackingCode)
                    : $lockedOrder->tracking_code,
            ]);

            if ($status === OrderStatus::Paid || $status === OrderStatus::Delivered) {
                if ($lockedOrder->payment_status !== PaymentStatus::Approved) {
                    return $this->confirmPayment($lockedOrder, $admin);
                }
            }

            return OrderData::fromModel($lockedOrder->refresh()->load(['items', 'user']));
        });

        StorefrontCache::invalidate('admin');

        return $updated;
    }
}
