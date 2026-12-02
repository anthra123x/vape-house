<?php

namespace App\Domains\Orders\DTOs;

use App\Domains\Shared\Enums\PaymentMethod;
use Spatie\LaravelData\Data;

class PlaceOrderInputData extends Data
{
    public function __construct(
        public string $idempotencyKey,
        public int $shippingRateId,
        public PaymentMethod $paymentMethod,
        public string $recipientName,
        public string $phone,
        public string $department,
        public string $city,
        public string $addressLine,
        public ?string $neighborhood,
        public ?string $notes,
        public ?string $birthDate,
        public int $pointsToRedeem = 0,
        public bool $saveAddress = true,
        public ?string $addressLabel = 'Principal',
        public string $documentType = 'CC',
        public ?string $documentId = null,
    ) {}
}
