<?php

namespace App\Http\Requests\Storefront;

use Illuminate\Foundation\Http\FormRequest;

class VerifyAgeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'birth_date' => ['required', 'date', 'after:1900-01-01', 'before_or_equal:today'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'birth_date.required' => 'Ingresa tu fecha de nacimiento para verificar mayoría de edad.',
            'birth_date.date' => 'Ingresa una fecha de nacimiento válida.',
            'birth_date.after' => 'Ingresa una fecha de nacimiento válida.',
            'birth_date.before_or_equal' => 'La fecha de nacimiento no puede estar en el futuro.',
        ];
    }
}
