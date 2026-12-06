<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Throwable;

class HealthController extends Controller
{
    private const STALE_QUEUE_THRESHOLD_SECONDS = 300;

    private const L1_CACHE_TTL_SECONDS = 5;

    public function __invoke(): JsonResponse
    {
        $l1Name = config('cache.storefront_l1');
        $useL1MicroCache = is_string($l1Name) && $l1Name !== '' && config('queue.default') !== 'database';

        if ($useL1MicroCache) {
            try {
                $cached = Cache::store($l1Name)->get('healthz:cached_payload');
                if (is_array($cached) && ($cached['status'] ?? null) === 'ok') {
                    return response()
                        ->json($cached, 200)
                        ->header('Cache-Control', 'no-store, private');
                }
            } catch (Throwable) {
                // Fall through to live probe when L1 store is unavailable.
            }
        }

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
            if (is_string($l1Name) && $l1Name !== '') {
                $store = Cache::store($l1Name);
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
        $payload = [
            'status' => $allOk ? 'ok' : 'degraded',
            'checks' => [
                'database' => $databaseOk ? 'ok' : 'error',
                'cache' => $cacheOk ? 'ok' : 'error',
                'queue' => $queueOk ? 'ok' : 'degraded',
            ],
        ];

        if ($useL1MicroCache && $allOk) {
            try {
                Cache::store($l1Name)->put('healthz:cached_payload', $payload, self::L1_CACHE_TTL_SECONDS);
            } catch (Throwable) {
                // Non-fatal micro-cache store failure.
            }
        }

        return response()
            ->json($payload, $allOk ? 200 : 503)
            ->header('Cache-Control', 'no-store, private');
    }
}
