<?php

namespace App\Http\Controllers\Webhooks;

use App\Domains\Orders\Services\OrderService;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentWebhookController extends Controller
{
    public function handle(
        Request $request,
        PaymentGatewayInterface $gateway,
        OrderService $orderService,
    ): JsonResponse {
        $signature = (string) $request->header('X-Payment-Signature', '');
        $rawBody = $request->getContent();

        if (! $gateway->verifyWebhookSignature($rawBody, $signature)) {
            return response()->json(['message' => 'Firma inválida.'], 401);
        }

        $validated = $request->validate([
            'order_number' => ['required', 'string', 'alpha_dash', 'max:40'],
            'status' => ['required', 'string', 'in:approved,pending,declined,voided'],
            'amount_cop' => ['nullable', 'integer', 'min:0'],
            'currency' => ['nullable', 'string', 'size:3'],
            'event_id' => ['nullable', 'string', 'max:120'],
        ]);

        $outcome = $orderService->processPaymentWebhook(
            orderNumber: $validated['order_number'],
            payloadHash: hash('sha256', $rawBody),
            status: $validated['status'],
            amountCop: isset($validated['amount_cop']) ? (int) $validated['amount_cop'] : null,
            currency: $validated['currency'] ?? null,
            providerEventId: $validated['event_id'] ?? null,
            rawPayload: $validated,
        );

        return match ($outcome) {
            'not_found' => response()->json(['message' => 'Orden no encontrada.'], 404),
            'duplicate' => response()->json(['acknowledged' => true, 'duplicate' => true]),
            default => response()->json(['acknowledged' => true]),
        };
    }
}
