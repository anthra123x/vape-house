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
        ]);

        if ($validated['status'] !== 'approved') {
            return response()->json(['acknowledged' => true]);
        }

        $outcome = $orderService->confirmPaymentFromWebhook(
            $validated['order_number'],
            hash('sha256', $rawBody),
            $validated['status']
        );

        return match ($outcome) {
            'not_found' => response()->json(['message' => 'Orden no encontrada.'], 404),
            'duplicate' => response()->json(['acknowledged' => true, 'duplicate' => true]),
            default => response()->json(['acknowledged' => true]),
        };
    }
}
