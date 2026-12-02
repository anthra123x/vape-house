<?php

namespace App\Domains\Catalog\Models;

use App\Domains\Inventory\Models\InventoryMovement;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProductVariant extends Model
{
    use HasFactory;

    protected $fillable = [
        'product_id',
        'sku',
        'flavor',
        'nicotine_mg',
        'color_name',
        'color_hex',
        'price_cop',
        'compare_at_price_cop',
        'stock_quantity',
        'reserved_quantity',
        'is_default',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'nicotine_mg' => 'integer',
            'price_cop' => 'integer',
            'compare_at_price_cop' => 'integer',
            'stock_quantity' => 'integer',
            'reserved_quantity' => 'integer',
            'is_default' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function inventoryMovements(): HasMany
    {
        return $this->hasMany(InventoryMovement::class);
    }

    public function availableStock(): int
    {
        return max(0, $this->stock_quantity - $this->reserved_quantity);
    }

    public function label(): string
    {
        $parts = [$this->flavor, "{$this->nicotine_mg}mg"];

        if ($this->color_name) {
            $parts[] = $this->color_name;
        }

        return implode(' · ', $parts);
    }
}

