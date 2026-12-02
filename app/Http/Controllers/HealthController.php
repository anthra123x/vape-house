<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Throwable;

class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $databaseOk = false;
        $cacheOk = false;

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

        $allOk = $databaseOk && $cacheOk;

        return response()->json([
            'status' => $allOk ? 'ok' : 'degraded',
            'checks' => [
                'database' => $databaseOk ? 'ok' : 'error',
                'cache' => $cacheOk ? 'ok' : 'error',
            ],
        ], $allOk ? 200 : 503);
    }
}
