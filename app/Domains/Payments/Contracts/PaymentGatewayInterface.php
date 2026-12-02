<?php

namespace App\Domains\Payments\Contracts;

use App\Domains\Orders\Models\Order;
use App\Domains\Payments\DTOs\PaymentInitResultData;

interface PaymentGatewayInterface
{
    public function initiate(Order $order): PaymentInitResultData;

    public function verifyWebhookSignature(string $payload, string $signature): bool;
}

