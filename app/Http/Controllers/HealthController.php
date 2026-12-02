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
            $probeKey = 'healthz:probe';
            Cache::put($probeKey, '1', 10);
            $cacheOk = Cache::get($probeKey) === '1';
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
