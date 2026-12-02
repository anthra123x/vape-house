<?php

namespace App\Http\Requests\Auth;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules;

class RegisterUserRequest extends FormRequest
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
        $minBirthDate = now()->subYears((int) config('store.min_age', 18))->toDateString();

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', 'unique:'.User::class],
            'phone' => ['nullable', 'string', 'max:32'],
            'document_type' => ['nullable', 'string', 'in:CC,CE,PPT,PAS'],
            'document_id' => ['nullable', 'string', 'min:5', 'max:20', 'regex:/^[A-Za-z0-9\-]+$/'],
            'birth_date' => ['required', 'date', 'after:1900-01-01', "before_or_equal:{$minBirthDate}"],
            'accept_privacy' => ['accepted'],
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'birth_date.required' => 'La fecha de nacimiento es obligatoria para verificar mayoría de edad (18+).',
            'birth_date.before_or_equal' => 'Debes ser mayor de 18 años para registrarte en la tienda.',
            'accept_privacy.accepted' => 'Debes autorizar la Política de Tratamiento de Datos Personales (Ley 1581 de 2012).',
        ];
    }
}
