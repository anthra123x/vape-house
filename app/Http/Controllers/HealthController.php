<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Throwable;

class HealthController extends Controller
{
    private const STALE_QUEUE_THRESHOLD_SECONDS = 300;

    public function __invoke(): JsonResponse
    {
        $databaseOk = false;
        $cacheOk = false;
        $queueOk = true;
        $pendingJobs = 0;

        try {
            DB::selectOne('SELECT 1');
            $databaseOk = true;
        } catch (Throwable) {
            $databaseOk = false;
        }

        try {
            $l1 = config('cache.storefront_l1');
            if (is_string($l1) && $l1 !== '') {
                $store = Cache::store($l1);
                $store->put('healthz:probe', '1', 10);
                $cacheOk = $store->get('healthz:probe') === '1';
            } else {
                // Avoid write-locks on Postgres cache table during read-only health probes.
                Cache::get('healthz:readonly_probe');
                $cacheOk = true;
            }
        } catch (Throwable) {
            $cacheOk = false;
        }

        if ($databaseOk && config('queue.default') === 'database') {
            try {
                $stats = DB::table('jobs')
                    ->whereNull('reserved_at')
                    ->selectRaw('COUNT(*) AS cnt, MIN(created_at) AS oldest_created_at')
                    ->first();

                $pendingJobs = (int) ($stats->cnt ?? 0);
                $oldestCreatedAt = $stats?->oldest_created_at;

                if ($pendingJobs > 0 && is_numeric($oldestCreatedAt)) {
                    $ageSeconds = max(0, time() - (int) $oldestCreatedAt);
                    if ($ageSeconds > self::STALE_QUEUE_THRESHOLD_SECONDS) {
                        $queueOk = false;
                    }
                }
            } catch (Throwable) {
                $queueOk = false;
            }
        }

        $allOk = $databaseOk && $cacheOk && $queueOk;

        return response()->json([
            'status' => $allOk ? 'ok' : 'degraded',
            'checks' => [
                'database' => $databaseOk ? 'ok' : 'error',
                'cache' => $cacheOk ? 'ok' : 'error',
                'queue' => $queueOk ? 'ok' : 'degraded',
            ],
            'queue_pending' => $pendingJobs,
            'sentry' => filled(config('sentry.dsn')) ? 'configured' : 'unconfigured',
        ], $allOk ? 200 : 503);
    }
}
