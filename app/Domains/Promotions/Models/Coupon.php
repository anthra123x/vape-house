<?php

namespace App\Domains\Promotions\Models;

use App\Domains\Shared\Enums\DiscountType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'name',
        'description',
        'discount_type',
        'discount_value',
        'min_order_cop',
        'max_discount_cop',
        'max_uses',
        'uses_count',
        'requires_account',
        'starts_at',
        'expires_at',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'discount_type' => DiscountType::class,
            'discount_value' => 'integer',
            'min_order_cop' => 'integer',
            'max_discount_cop' => 'integer',
            'max_uses' => 'integer',
            'uses_count' => 'integer',
            'requires_account' => 'boolean',
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }
}

