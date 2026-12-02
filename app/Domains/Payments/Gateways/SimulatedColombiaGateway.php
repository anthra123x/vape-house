<?php

namespace App\Domains\Payments\Gateways;

use App\Domains\Orders\Models\Order;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Domains\Payments\DTOs\PaymentInitResultData;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;

class SimulatedColombiaGateway implements PaymentGatewayInterface
{
    public function initiate(Order $order): PaymentInitResultData
    {
        if ($order->payment_method === PaymentMethod::Contraentrega) {
            return new PaymentInitResultData(
                provider: 'contraentrega',
                reference: $order->order_number,
                status: PaymentStatus::Pending,
                redirectUrl: null,
                instructions: 'Pagas en efectivo o datáfono al recibir tu pedido con la transportadora.',
            );
        }

        return new PaymentInitResultData(
            provider: $order->payment_method->value,
            reference: 'COL-'.$order->order_number,
            status: PaymentStatus::Pending,
            redirectUrl: null,
            instructions: 'Pasarela en modo sandbox lista para aprobación simulada o integración Wompi/MercadoPago.',
        );
    }

    public function verifyWebhookSignature(string $payload, string $signature): bool
    {
        $configuredSecret = config('services.payments.webhook_secret');
        $secret = is_string($configuredSecret) && trim($configuredSecret) !== ''
            ? $configuredSecret
            : (app()->environment(['local', 'testing']) ? 'vaprz-colombia-dev-secret' : '');

        if ($secret === '') {
            return false;
        }

        $normalizedSig = str_starts_with($signature, 'sha256=')
            ? substr($signature, 7)
            : $signature;

        if ($normalizedSig === '') {
            return false;
        }

        $expected = hash_hmac('sha256', $payload, $secret);

        return hash_equals($expected, $normalizedSig);
    }
}
