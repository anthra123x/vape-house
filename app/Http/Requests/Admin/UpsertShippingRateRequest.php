<?php

namespace App\Http\Requests\Admin;

use App\Domains\Shipping\DTOs\UpsertShippingRateData;
use Illuminate\Foundation\Http\FormRequest;

class UpsertShippingRateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdmin();
    }

    public function rules(): array
    {
        return [
            'carrier_name' => ['required', 'string', 'max:100'],
            'zone_name' => ['required', 'string', 'max:120'],
            'department' => ['nullable', 'string', 'max:80'],
            'city' => ['nullable', 'string', 'max:80'],
            'base_rate_cop' => ['required', 'integer', 'min:0', 'max:10000000'],
            'free_shipping_threshold_cop' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'estimated_days_min' => ['required', 'integer', 'min:1', 'max:30'],
            'estimated_days_max' => ['required', 'integer', 'gte:estimated_days_min', 'max:30'],
            'is_active' => ['required', 'boolean'],
            'notes' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function toDto(): UpsertShippingRateData
    {
        $v = $this->validated();

        return new UpsertShippingRateData(
            carrierName: $v['carrier_name'],
            zoneName: $v['zone_name'],
            department: $v['department'] ?: null,
            city: $v['city'] ?: null,
            baseRateCop: (int) $v['base_rate_cop'],
            freeShippingThresholdCop: isset($v['free_shipping_threshold_cop']) && $v['free_shipping_threshold_cop'] !== ''
                ? (int) $v['free_shipping_threshold_cop']
                : null,
            estimatedDaysMin: (int) $v['estimated_days_min'],
            estimatedDaysMax: (int) $v['estimated_days_max'],
            isActive: (bool) $v['is_active'],
            notes: $v['notes'] ?? null,
        );
    }
}
