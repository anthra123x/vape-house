<?php

namespace App\Http\Requests\Account;

use App\Domains\Identity\DTOs\UpsertAddressData;
use Illuminate\Foundation\Http\FormRequest;

class StoreAddressRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'label' => ['required', 'string', 'max:64'],
            'recipient_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:32'],
            'department' => ['required', 'string', 'max:80'],
            'city' => ['required', 'string', 'max:80'],
            'address_line' => ['required', 'string', 'max:200'],
            'neighborhood' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:255'],
            'is_default' => ['nullable', 'boolean'],
        ];
    }

    public function toDto(): UpsertAddressData
    {
        $v = $this->validated();

        return new UpsertAddressData(
            label: $v['label'],
            recipientName: $v['recipient_name'],
            phone: $v['phone'],
            department: $v['department'],
            city: $v['city'],
            addressLine: $v['address_line'],
            neighborhood: $v['neighborhood'] ?? null,
            notes: $v['notes'] ?? null,
            isDefault: (bool) ($v['is_default'] ?? false),
        );
    }
}

