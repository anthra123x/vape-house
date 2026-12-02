<?php

namespace App\Domains\Shipping\DTOs;

use Spatie\LaravelData\Data;

class UpsertShippingRateData extends Data
{
    public function __construct(
        public string $carrierName,
        public string $zoneName,
        public ?string $department,
        public ?string $city,
        public int $baseRateCop,
        public ?int $freeShippingThresholdCop,
        public int $estimatedDaysMin,
        public int $estimatedDaysMax,
        public bool $isActive = true,
        public ?string $notes = null,
    ) {}
}

