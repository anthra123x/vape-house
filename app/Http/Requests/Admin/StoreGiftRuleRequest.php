<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class StoreGiftRuleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdmin();
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:255'],
            'min_order_cop' => ['required', 'integer', 'min:1000', 'max:100000000'],
            'gift_product_variant_id' => ['required', 'integer', 'min:1', 'max:2147483647', 'exists:product_variants,id'],
            'gift_label' => ['required', 'string', 'max:120'],
            'requires_account' => ['required', 'boolean'],
        ];
    }
}
