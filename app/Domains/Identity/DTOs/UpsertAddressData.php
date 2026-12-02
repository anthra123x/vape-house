<?php

namespace App\Domains\Identity\DTOs;

use Spatie\LaravelData\Data;

class UpsertAddressData extends Data
{
    public function __construct(
        public string $label,
        public string $recipientName,
        public string $phone,
        public string $department,
        public string $city,
        public string $addressLine,
        public ?string $neighborhood = null,
        public ?string $notes = null,
        public bool $isDefault = false,
    ) {}
}

