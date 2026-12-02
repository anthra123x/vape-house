<?php

namespace App\Domains\Payments\Gateways;

use App\Domains\Orders\Models\Order;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Domains\Payments\DTOs\PaymentInitResultData;
use App\Domains\Shared\Enums\PaymentMethod;
use App\Domains\Shared\Enums\PaymentStatus;
use App\Domains\Shared\Exceptions\DomainException;

class SimulatedColombiaGateway implements PaymentGatewayInterface
{
    private const DEV_FALLBACK_SECRET = 'vaprz-colombia-dev-secret';

    private const MIN_PROD_SECRET_LENGTH = 24;

    public function initiate(Order $order): PaymentInitResultData
    {
        if ($order->payment_method === PaymentMethod::Contraentrega) {
            return new PaymentInitResultData(
                provider: 'contraentrega',
                reference: $order->order_number,
                status: PaymentStatus::Pending,
                redirectUrl: null,
                instructions: 'Pagas en efectivo o datáfono al recibir tu pedido con la transportadora. Presenta tu cédula original (18+) al mensajero.',
                isSandbox: false,
            );
        }

        if (! $this->supportsMethod($order->payment_method)) {
            throw new DomainException(
                'La pasarela de pagos en línea no está configurada con credenciales productivas. Selecciona pago contraentrega.',
                'payment_method',
                503,
            );
        }

        return new PaymentInitResultData(
            provider: $order->payment_method->value,
            reference: 'COL-'.$order->order_number,
            status: PaymentStatus::Pending,
            redirectUrl: null,
            instructions: app()->isProduction()
                ? 'Pago en validación por pasarela segura. Tu pedido se confirmará automáticamente al recibir la notificación.'
                : 'Pasarela en modo sandbox lista para aprobación simulada o integración Wompi/MercadoPago.',
            isSandbox: ! app()->isProduction(),
        );
    }

    public function supportsMethod(PaymentMethod $method): bool
    {
        if ($method === PaymentMethod::Contraentrega) {
            return true;
        }

        if (! app()->isProduction()) {
            return true;
        }

        return $this->isProductionReady();
    }

    public function isProductionReady(): bool
    {
        $configuredSecret = config('services.payments.webhook_secret');
        if (! is_string($configuredSecret)) {
            return false;
        }

        $trimmed = trim($configuredSecret);
        if (strlen($trimmed) < self::MIN_PROD_SECRET_LENGTH) {
            return false;
        }

        return ! hash_equals(self::DEV_FALLBACK_SECRET, $trimmed);
    }

    public function verifyWebhookSignature(string $payload, string $signature): bool
    {
        $configuredSecret = config('services.payments.webhook_secret');
        $secret = '';

        if (is_string($configuredSecret) && trim($configuredSecret) !== '') {
            $trimmed = trim($configuredSecret);
            if (! app()->isProduction() || $this->isProductionReady()) {
                $secret = $trimmed;
            }
        } elseif (app()->environment(['local', 'testing'])) {
            $secret = self::DEV_FALLBACK_SECRET;
        }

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
