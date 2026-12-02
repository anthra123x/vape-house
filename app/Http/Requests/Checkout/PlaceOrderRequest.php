<?php

namespace App\Http\Requests\Checkout;

use App\Domains\Orders\DTOs\PlaceOrderInputData;
use App\Domains\Shared\Enums\PaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PlaceOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'idempotency_key' => ['required', 'string', 'max:100', 'regex:/^[A-Za-z0-9\-_]+$/'],
            'shipping_rate_id' => ['required', 'integer', 'min:1', 'max:2147483647', 'exists:shipping_rates,id'],
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'recipient_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:32'],
            'document_type' => ['required', 'string', 'in:CC,CE,PPT,PAS'],
            'document_id' => ['required', 'string', 'min:5', 'max:20', 'regex:/^[A-Za-z0-9\-]+$/'],
            'department' => ['required', 'string', 'max:80'],
            'city' => ['required', 'string', 'max:80'],
            'address_line' => ['required', 'string', 'max:200'],
            'neighborhood' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
            'birth_date' => ['nullable', 'date', 'after:1900-01-01', 'before_or_equal:today'],
            'points_to_redeem' => ['nullable', 'integer', 'min:0', 'max:10000000'],
            'save_address' => ['nullable', 'boolean'],
            'address_label' => ['nullable', 'string', 'max:64'],
            'confirm_age' => ['accepted'],
            'accept_legal' => ['accepted'],
        ];
    }

    public function messages(): array
    {
        return [
            'document_id.required' => 'Ingresa tu número de cédula o documento para verificación de entrega 18+.',
            'document_id.regex' => 'El número de documento solo puede contener letras, números y guiones.',
            'confirm_age.accepted' => 'Debes confirmar que eres mayor de 18 años para realizar la compra.',
            'accept_legal.accepted' => 'Debes aceptar los Términos y Condiciones y la Política de Tratamiento de Datos.',
        ];
    }

    public function toDto(): PlaceOrderInputData
    {
        $validated = $this->validated();

        return new PlaceOrderInputData(
            idempotencyKey: $validated['idempotency_key'],
            shippingRateId: (int) $validated['shipping_rate_id'],
            paymentMethod: PaymentMethod::from($validated['payment_method']),
            recipientName: $validated['recipient_name'],
            phone: $validated['phone'],
            department: $validated['department'],
            city: $validated['city'],
            addressLine: $validated['address_line'],
            neighborhood: $validated['neighborhood'] ?? null,
            notes: $validated['notes'] ?? null,
            birthDate: $validated['birth_date'] ?? null,
            pointsToRedeem: (int) ($validated['points_to_redeem'] ?? 0),
            saveAddress: (bool) ($validated['save_address'] ?? true),
            addressLabel: $validated['address_label'] ?? 'Principal',
            documentType: strtoupper($validated['document_type']),
            documentId: strtoupper(trim($validated['document_id'])),
        );
    }
}
