<?php

namespace App\Domains\Shipping\DTOs;

use App\Domains\Shipping\Models\ShippingRate;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class ShippingRateData extends Data
{
    public function __construct(
        public int $id,
        public string $carrierName,
        public string $zoneName,
        public ?string $department,
        public ?string $city,
        public int $baseRateCop,
        public ?int $freeShippingThresholdCop,
        public int $estimatedDaysMin,
        public int $estimatedDaysMax,
        public bool $isActive,
        public ?string $notes,
    ) {}

    public static function fromModel(ShippingRate $rate): self
    {
        return new self(
            id: $rate->id,
            carrierName: $rate->carrier_name,
            zoneName: $rate->zone_name,
            department: $rate->department,
            city: $rate->city,
            baseRateCop: $rate->base_rate_cop,
            freeShippingThresholdCop: $rate->free_shipping_threshold_cop,
            estimatedDaysMin: $rate->estimated_days_min,
            estimatedDaysMax: $rate->estimated_days_max,
            isActive: $rate->is_active,
            notes: $rate->notes,
        );
    }
}

