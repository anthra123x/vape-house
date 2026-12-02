<?php

namespace App\Domains\Promotions\Models;

use App\Domains\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GiftRule extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'description',
        'min_order_cop',
        'gift_product_variant_id',
        'gift_label',
        'requires_account',
        'starts_at',
        'expires_at',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'min_order_cop' => 'integer',
            'requires_account' => 'boolean',
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    public function giftVariant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'gift_product_variant_id');
    }
}

