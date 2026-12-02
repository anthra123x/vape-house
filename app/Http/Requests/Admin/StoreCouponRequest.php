<?php

namespace App\Http\Requests\Admin;

use App\Domains\Shared\Enums\DiscountType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCouponRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdmin();
    }

    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'max:48', 'unique:coupons,code'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:255'],
            'discount_type' => ['required', Rule::enum(DiscountType::class)],
            'discount_value' => ['required', 'integer', 'min:0', 'max:100000000'],
            'min_order_cop' => ['required', 'integer', 'min:0', 'max:100000000'],
            'max_discount_cop' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'max_uses' => ['nullable', 'integer', 'min:1', 'max:10000000'],
            'max_uses_per_user' => ['nullable', 'integer', 'min:1', 'max:1000'],
            'requires_account' => ['required', 'boolean'],
            'expires_at' => ['nullable', 'date', 'after:2020-01-01', 'before:2100-01-01'],
        ];
    }
}
