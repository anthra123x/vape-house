<?php

namespace App\Domains\Inventory\Services;

use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Inventory\Exceptions\InsufficientStockException;
use App\Domains\Inventory\Models\InventoryMovement;
use App\Domains\Orders\Models\Order;
use App\Domains\Shared\Enums\InventoryMovementType;
use App\Domains\Shared\Support\StorefrontCache;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class InventoryService
{
    /**
     * Locks variants in deterministic ascending ID order to avoid deadlocks.
     *
     * @param  array<int, array{variant_id: int, quantity: int, is_gift?: bool}>  $requestedLines
     * @return Collection<int, ProductVariant> keyed by variant_id
     */
    public function lockAndDeduct(array $requestedLines, Order $order, User $actor): Collection
    {
        $aggregated = [];
        foreach ($requestedLines as $line) {
            $vid = $line['variant_id'];
            $aggregated[$vid] = ($aggregated[$vid] ?? 0) + $line['quantity'];
        }

        $variantIds = array_keys($aggregated);
        sort($variantIds);

        $variants = ProductVariant::query()
            ->with('product')
            ->whereIn('id', $variantIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        foreach ($aggregated as $variantId => $qty) {
            /** @var ProductVariant|null $variant */
            $variant = $variants->get($variantId);

            if (! $variant || ! $variant->is_active || ! $variant->product->is_active) {
                throw new InsufficientStockException('Una de las variantes seleccionadas ya no está disponible.');
            }

            if ($variant->availableStock() < $qty) {
                throw new InsufficientStockException(
                    "Stock insuficiente para {$variant->product->name} ({$variant->flavor}). Disponible: {$variant->availableStock()}."
                );
            }

            $variant->decrement('stock_quantity', $qty);

            InventoryMovement::create([
                'product_variant_id' => $variant->id,
                'user_id' => $actor->id,
                'order_id' => $order->id,
                'type' => InventoryMovementType::Out,
                'quantity_delta' => -$qty,
                'reason' => "Orden {$order->order_number}",
            ]);
        }

        return $variants;
    }

    public function adjustStock(ProductVariant $variant, int $newStockQuantity, User $actor, string $reason): ProductVariant
    {
        [$updated, $delta] = DB::transaction(function () use ($variant, $newStockQuantity, $actor, $reason): array {
            $locked = ProductVariant::query()->whereKey($variant->id)->lockForUpdate()->firstOrFail();
            $delta = $newStockQuantity - $locked->stock_quantity;

            $locked->update(['stock_quantity' => max(0, $newStockQuantity)]);

            if ($delta !== 0) {
                InventoryMovement::create([
                    'product_variant_id' => $locked->id,
                    'user_id' => $actor->id,
                    'type' => InventoryMovementType::Adjustment,
                    'quantity_delta' => $delta,
                    'reason' => $reason,
                ]);
            }

            return [$locked->refresh(), $delta];
        });

        if ($delta !== 0) {
            StorefrontCache::invalidateMany(['catalog', 'promotions']);
        }

        return $updated;
    }

    public function restockOrder(Order $order, ?User $actor, string $reason): void
    {
        $order->loadMissing('items');

        $variantIds = $order->items
            ->pluck('product_variant_id')
            ->filter()
            ->unique()
            ->sort()
            ->values()
            ->all();

        if ($variantIds === []) {
            return;
        }

        $variants = ProductVariant::query()
            ->whereIn('id', $variantIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        foreach ($order->items as $item) {
            $variant = $variants->get($item->product_variant_id);
            if (! $variant) {
                continue;
            }

            $variant->increment('stock_quantity', $item->quantity);

            InventoryMovement::create([
                'product_variant_id' => $variant->id,
                'user_id' => $actor?->id,
                'order_id' => $order->id,
                'type' => InventoryMovementType::Release,
                'quantity_delta' => $item->quantity,
                'reason' => $reason,
            ]);
        }
    }
}
