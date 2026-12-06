<?php

namespace App\Domains\Payments\Contracts;

use App\Domains\Orders\Models\Order;
use App\Domains\Payments\DTOs\PaymentInitResultData;
use App\Domains\Shared\Enums\PaymentMethod;

interface PaymentGatewayInterface
{
    public function initiate(Order $order): PaymentInitResultData;

    public function verifyWebhookSignature(string $payload, string $signature): bool;

    public function supportsMethod(PaymentMethod $method): bool;

    public function canInitiateMethod(PaymentMethod $method): bool;

    public function canVerifyWebhook(): bool;

    public function isProductionReady(): bool;
}
