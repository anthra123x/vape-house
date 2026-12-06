<?php

namespace App\Domains\Orders\Models;

use App\Domains\Shared\Enums\OrderStatus;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;
use App\Domains\Shipping\Models\ShippingRate;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $order_number
 * @property int $user_id
 * @property string $idempotency_key
 * @property OrderStatus $status
 * @property PaymentMethod $payment_method
 * @property PaymentStatus $payment_status
 * @property int $subtotal_cop
 * @property int $discount_cop
 * @property int $shipping_cop
 * @property int $tax_rate_percent
 * @property int $tax_cop
 * @property int $points_redeemed
 * @property int $points_discount_cop
 * @property int $points_earned
 * @property int $total_cop
 * @property string|null $coupon_code
 * @property int|null $shipping_rate_id
 * @property string $shipping_carrier
 * @property string $shipping_zone
 * @property array<string, string|null> $shipping_address_snapshot
 * @property string|null $tracking_code
 * @property string|null $document_type
 * @property string|null $document_id
 * @property CarbonInterface $age_verified_at
 * @property CarbonInterface|null $legal_accepted_at
 * @property string|null $notes
 * @property CarbonInterface|null $paid_at
 * @property CarbonInterface|null $cancelled_at
 * @property string|null $cancellation_reason
 * @property CarbonInterface $created_at
 * @property CarbonInterface $updated_at
 * @property-read User $user
 * @property-read Collection<int, OrderItem> $items
 */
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
        'cancelled_at',
        'cancellation_reason',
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
            'cancelled_at' => 'datetime',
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
