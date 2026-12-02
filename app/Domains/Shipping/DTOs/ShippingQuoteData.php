<?php

namespace App\Domains\Shipping\DTOs;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class ShippingQuoteData extends Data
{
    public function __construct(
        public int $rateId,
        public string $carrierName,
        public string $zoneName,
        public ?string $department,
        public ?string $city,
        public int $baseRateCop,
        public int $effectiveCostCop,
        public bool $isFree,
        public ?int $freeShippingThresholdCop,
        public int $estimatedDaysMin,
        public int $estimatedDaysMax,
        public ?string $notes,
    ) {}
}

