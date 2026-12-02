<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

class ObservabilityStatusCommand extends Command
{
    protected $signature = 'app:observability-status';

    protected $description = 'Inspect Sentry, database pg_stat_statements, queue backlog, and cache parity status';

    public function handle(): int
    {
        $sentryConfigured = filled(config('sentry.dsn'));
        $queueDriver = (string) config('queue.default');
        $cacheDefault = (string) config('cache.default');
        $cacheL1 = config('cache.storefront_l1') ?: 'disabled';
        $cacheLimiter = config('cache.limiter') ?: $cacheDefault;

        $this->line('Observability & Runtime Status:');
        $this->line(' - Environment: '.app()->environment());
        $this->line(' - Sentry DSN: '.($sentryConfigured ? 'configured' : 'not configured'));
        $this->line(" - Cache L2 / L1 / Limiter: {$cacheDefault} / {$cacheL1} / {$cacheLimiter}");
        $this->line(" - Queue Connection: {$queueDriver}");

        try {
            $ext = DB::selectOne("SELECT extversion FROM pg_extension WHERE extname = 'pg_stat_statements'");
            $this->line(' - pg_stat_statements extension: '.($ext ? "installed ({$ext->extversion})" : 'missing'));

            if ($ext) {
                try {
                    $count = DB::selectOne('SELECT COUNT(*) AS cnt FROM pg_stat_statements');
                    $this->line(' - pg_stat_statements view: active ('.($count->cnt ?? 0).' tracked statements)');
                } catch (Throwable $e) {
                    $this->warn(' - pg_stat_statements view unavailable (requires shared_preload_libraries=pg_stat_statements): '.$e->getMessage());
                }
            }
        } catch (Throwable $e) {
            $this->warn(' - Database extension probe skipped: '.$e->getMessage());
        }

        if ($queueDriver === 'database') {
            try {
                $pending = DB::table('jobs')->count();
                $failed = DB::table('failed_jobs')->count();
                $this->line(" - Queue backlog: {$pending} pending, {$failed} failed");
            } catch (Throwable $e) {
                $this->warn(' - Queue table probe failed: '.$e->getMessage());
            }
        }

        return self::SUCCESS;
    }
}
