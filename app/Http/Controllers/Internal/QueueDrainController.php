<?php

namespace App\Http\Controllers\Internal;

use App\Domains\Orders\Services\OrderLifecycleService;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;

class QueueDrainController extends Controller
{
    public function __invoke(Request $request, OrderLifecycleService $orderLifecycle): JsonResponse
    {
        $configuredToken = config('services.payments.cron_secret');
        if (! is_string($configuredToken) || strlen(trim($configuredToken)) < 24) {
            return response()->json(['message' => 'Queue drain token is not configured.'], 503);
        }

        $providedToken = (string) ($request->bearerToken() ?: $request->header('X-Queue-Drain-Token', ''));
        if ($providedToken === '' || ! hash_equals(trim($configuredToken), trim($providedToken))) {
            return response()->json(['message' => 'Unauthorized.'], 401);
        }

        $expiredOrders = $orderLifecycle->expirePendingOrders();

        if (config('queue.default') === 'sync') {
            return response()->json([
                'status' => 'skipped',
                'reason' => 'Queue connection is sync.',
                'expired_orders' => $expiredOrders,
            ]);
        }

        $exitCode = Artisan::call('queue:work', [
            '--stop-when-empty' => true,
            '--max-time' => 20,
            '--tries' => 3,
            '--no-interaction' => true,
        ]);

        return response()->json([
            'status' => $exitCode === 0 ? 'ok' : 'error',
            'exit_code' => $exitCode,
            'expired_orders' => $expiredOrders,
        ], $exitCode === 0 ? 200 : 500);
    }
}
