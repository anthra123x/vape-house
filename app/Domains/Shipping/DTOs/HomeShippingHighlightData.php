<?php

namespace App\Domains\Shipping\DTOs;

use App\Domains\Shipping\Models\ShippingRate;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class HomeShippingHighlightData extends Data
{
    public function __construct(
        public int $rateId,
        public string $carrierName,
        public string $zoneName,
        public int $baseRateCop,
        public ?int $freeShippingThresholdCop,
        public int $estimatedDaysMin,
        public int $estimatedDaysMax,
    ) {}

    public static function fromModel(ShippingRate $rate): self
    {
        return new self(
            rateId: $rate->id,
            carrierName: $rate->carrier_name,
            zoneName: $rate->zone_name,
            baseRateCop: $rate->base_rate_cop,
            freeShippingThresholdCop: $rate->free_shipping_threshold_cop,
            estimatedDaysMin: $rate->estimated_days_min,
            estimatedDaysMax: $rate->estimated_days_max,
        );
    }
}
