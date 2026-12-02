<?php

namespace App\Domains\Identity\DTOs;

use App\Domains\Identity\Models\UserAddress;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class UserAddressData extends Data
{
    public function __construct(
        public int $id,
        public string $label,
        public string $recipientName,
        public string $phone,
        public string $department,
        public string $city,
        public string $addressLine,
        public ?string $neighborhood,
        public ?string $notes,
        public bool $isDefault,
    ) {}

    public static function fromModel(UserAddress $address): self
    {
        return new self(
            id: $address->id,
            label: $address->label,
            recipientName: $address->recipient_name,
            phone: $address->phone,
            department: $address->department,
            city: $address->city,
            addressLine: $address->address_line,
            neighborhood: $address->neighborhood,
            notes: $address->notes,
            isDefault: $address->is_default,
        );
    }
}

