<?php

namespace App\Domains\Orders\Services;

use App\Domains\Orders\DTOs\OrderData;
use App\Domains\Orders\Models\Order;
use App\Domains\Shared\Enums\OrderStatus;
use App\Models\User;
use Illuminate\Support\Collection;

class OrderService
{
    public function __construct(
        private readonly OrderLifecycleService $lifecycle,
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
    ): string {
        return $this->lifecycle->processPaymentWebhook(
            $orderNumber,
            $payloadHash,
            $status,
            $amountCop,
            $currency,
            $providerEventId,
            $rawPayload,
        );
    }

    public function confirmPaymentFromWebhook(string $orderNumber, string $payloadHash, string $status = 'approved'): string
    {
        return $this->lifecycle->processPaymentWebhook($orderNumber, $payloadHash, $status);
    }

    public function confirmPayment(Order $order, User $actor): OrderData
    {
        return $this->lifecycle->confirmPayment($order, $actor);
    }

    public function updateStatus(Order $order, OrderStatus $status, ?string $trackingCode, User $admin): OrderData
    {
        return $this->lifecycle->transitionStatus($order, $status, $trackingCode, $admin);
    }
}
