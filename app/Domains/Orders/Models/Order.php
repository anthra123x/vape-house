<?php

namespace App\Domains\Orders\Models;

use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;
use App\Domains\Shipping\Models\ShippingRate;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    use HasFactory;

    protected $fillable = [
        'order_number',
        'user_id',
        'idempotency_key',
        'status',
        'payment_method',
        'payment_status',
        'subtotal_cop',
        'discount_cop',
        'shipping_cop',
        'tax_rate_percent',
        'tax_cop',
        'points_redeemed',
        'points_discount_cop',
        'points_earned',
        'total_cop',
        'coupon_code',
        'shipping_rate_id',
        'shipping_carrier',
        'shipping_zone',
        'shipping_address_snapshot',
        'tracking_code',
        'document_type',
        'document_id',
        'age_verified_at',
        'legal_accepted_at',
        'notes',
        'paid_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'payment_method' => PaymentMethod::class,
            'payment_status' => PaymentStatus::class,
            'subtotal_cop' => 'integer',
            'discount_cop' => 'integer',
            'shipping_cop' => 'integer',
            'tax_rate_percent' => 'integer',
            'tax_cop' => 'integer',
            'points_redeemed' => 'integer',
            'points_discount_cop' => 'integer',
            'points_earned' => 'integer',
            'total_cop' => 'integer',
            'shipping_address_snapshot' => 'array',
            'age_verified_at' => 'datetime',
            'legal_accepted_at' => 'datetime',
            'paid_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function shippingRate(): BelongsTo
    {
        return $this->belongsTo(ShippingRate::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }
}
