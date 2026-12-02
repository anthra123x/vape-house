<?php

namespace App\Domains\Shipping\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ShippingRate extends Model
{
    use HasFactory;

    protected $fillable = [
        'carrier_name',
        'zone_name',
        'department',
        'city',
        'base_rate_cop',
        'free_shipping_threshold_cop',
        'estimated_days_min',
        'estimated_days_max',
        'is_active',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'base_rate_cop' => 'integer',
            'free_shipping_threshold_cop' => 'integer',
            'estimated_days_min' => 'integer',
            'estimated_days_max' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}

