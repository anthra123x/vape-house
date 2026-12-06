<?php

namespace App\Providers;

use App\Domains\Cart\Services\CartService;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Domains\Payments\Gateways\SimulatedColombiaGateway;
use App\Domains\Shared\Support\StorefrontCache;
use App\Http\Support\RequestTelemetry;
use App\Support\InertiaHttpGateway;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Connection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Events\ConnectionEstablished;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Http\Events\RequestHandled;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Inertia\Ssr\Gateway;
use RuntimeException;
use Throwable;
use WeakMap;

class AppServiceProvider extends ServiceProvider
{
    /** @var WeakMap<object, bool>|null */
    private static ?WeakMap $registeredObservabilityApps = null;

    /** @var WeakMap<object, bool>|null */
    private static ?WeakMap $configuredPgsqlPdos = null;

    public function register(): void
    {
        $this->app->bind(PaymentGatewayInterface::class, SimulatedColombiaGateway::class);
        $this->app->bind(Gateway::class, InertiaHttpGateway::class);
    }

    public function boot(): void
    {
        $this->configureTrustedProxies();
        $this->configureLazyLoadingVisibility();
        $this->configureDatabaseObservabilityAndTimeouts();

        if ($this->app->isProduction()) {
            URL::forceScheme('https');
        }

        $this->configureRoutePatterns();
        $this->configureRateLimiters();
        $this->registerLifecycleResetListener();
    }

    private function configureTrustedProxies(): void
    {
        TrustProxies::withHeaders(
            Request::HEADER_X_FORWARDED_FOR
            | Request::HEADER_X_FORWARDED_HOST
            | Request::HEADER_X_FORWARDED_PORT
            | Request::HEADER_X_FORWARDED_PROTO
        );

        $configured = config('app.trusted_proxies');
        if (! is_string($configured) || trim($configured) === '') {
            TrustProxies::at([]);

            return;
        }

        $trimmed = trim($configured);
        if ($trimmed === '*' || $trimmed === '**') {
            TrustProxies::at($trimmed);

            return;
        }

        $proxies = array_values(array_filter(array_map('trim', explode(',', $trimmed))));
        TrustProxies::at($proxies);
    }

    private function configureLazyLoadingVisibility(): void
    {
        Model::preventLazyLoading();

        if ($this->app->isProduction()) {
            Model::handleLazyLoadingViolationUsing(static function (Model $model, string $relation): void {
                $message = sprintf('Attempted to lazy load [%s] on model [%s].', $relation, $model::class);
                Log::error($message, [
                    'model' => $model::class,
                    'relation' => $relation,
                ]);
                report(new RuntimeException($message));
            });

            return;
        }

        Model::handleLazyLoadingViolationUsing(null);
    }

    private function configureDatabaseObservabilityAndTimeouts(): void
    {
        self::$registeredObservabilityApps ??= new WeakMap;

        $dbManager = $this->app->make('db');
        if (isset(self::$registeredObservabilityApps[$dbManager])) {
            return;
        }

        self::$registeredObservabilityApps[$dbManager] = true;

        DB::listen(static function (QueryExecuted $event): void {
            RequestTelemetry::recordQuery($event->time);

            $thresholdMs = max(50, (int) config('app.slow_query_ms', 80));
            if ($event->time >= $thresholdMs) {
                Log::warning('Slow database query detected', [
                    'connection' => $event->connectionName,
                    'time_ms' => round($event->time, 2),
                    'sql' => $event->sql,
                ]);
            }
        });

        Event::listen(ConnectionEstablished::class, function (ConnectionEstablished $event): void {
            if ($this->app->runningInConsole() || $event->connection->getDriverName() !== 'pgsql') {
                return;
            }

            $statementMs = max(0, (int) config('database.connections.pgsql.statement_timeout_ms', 8000));
            $lockMs = max(0, (int) config('database.connections.pgsql.lock_timeout_ms', 5000));

            self::applyPgsqlTimeouts($event->connection, $statementMs, $lockMs);
        });
    }

    public static function applyPgsqlTimeouts(Connection $connection, int $statementTimeoutMs, int $lockTimeoutMs): bool
    {
        if ($connection->getDriverName() !== 'pgsql') {
            return false;
        }

        self::$configuredPgsqlPdos ??= new WeakMap;

        try {
            $pdo = $connection->getPdo();
            if (isset(self::$configuredPgsqlPdos[$pdo])) {
                return false;
            }

            self::$configuredPgsqlPdos[$pdo] = true;

            $statements = [];
            if ($statementTimeoutMs > 0) {
                $statements[] = sprintf('SET statement_timeout = %d', $statementTimeoutMs);
            }
            if ($lockTimeoutMs > 0) {
                $statements[] = sprintf('SET lock_timeout = %d', $lockTimeoutMs);
            }

            if ($statements !== []) {
                $pdo->exec(implode('; ', $statements));
            }

            return $statements !== [];
        } catch (Throwable) {
            return false;
        }
    }

    private function registerLifecycleResetListener(): void
    {
        self::$registeredObservabilityApps ??= new WeakMap;

        $events = $this->app->make('events');
        if (isset(self::$registeredObservabilityApps[$events])) {
            return;
        }

        self::$registeredObservabilityApps[$events] = true;

        Event::listen(RequestHandled::class, static function (): void {
            StorefrontCache::flushMemory();
            CartService::flushMemory();
            RequestTelemetry::reset();
        });
    }

    private function configureRoutePatterns(): void
    {
        foreach (['cartItem', 'address', 'order', 'variant', 'shippingRate', 'coupon', 'giftRule'] as $param) {
            Route::pattern($param, '[1-9][0-9]{0,17}');
        }
    }

    private function configureRateLimiters(): void
    {
        $bySubject = fn (Request $request): string => $request->user()?->id
            ? 'user:'.$request->user()->id
            : 'ip:'.$this->resolveRateLimitIp($request);
        $byIp = fn (Request $request): string => 'ip:'.$this->resolveRateLimitIp($request);

        RateLimiter::for('coupon-apply', fn (Request $request): Limit => Limit::perMinute(10)->by($bySubject($request)));
        RateLimiter::for('cart-write', fn (Request $request): Limit => Limit::perMinute(60)->by($bySubject($request)));
        RateLimiter::for('checkout', fn (Request $request): Limit => Limit::perMinute(12)->by($bySubject($request)));
        RateLimiter::for('age-verify', fn (Request $request): Limit => Limit::perMinute(30)->by($byIp($request)));
        RateLimiter::for('auth-write', fn (Request $request): Limit => Limit::perMinute(15)->by($byIp($request)));
        RateLimiter::for('webhooks', fn (Request $request): Limit => Limit::perMinute(120)->by($byIp($request)));
        RateLimiter::for('login-ip', fn (Request $request): Limit => Limit::perMinute(30)->by($byIp($request)));
        RateLimiter::for('account-read', fn (Request $request): Limit => Limit::perMinute(90)->by($bySubject($request)));
        RateLimiter::for('healthz', fn (Request $request): Limit => Limit::perMinute(120)->by($byIp($request)));

        RateLimiter::for('storefront-read', function (Request $request) use ($bySubject): Limit {
            if ($request->filled('search')) {
                return Limit::perMinute((int) config('store.rate_limits.storefront_search', 60))->by($bySubject($request));
            }

            return Limit::perMinute((int) config('store.rate_limits.storefront_read', 600))->by($bySubject($request));
        });
    }

    private function resolveRateLimitIp(Request $request): string
    {
        if ($request->isFromTrustedProxy()) {
            $vercelIp = trim((string) $request->header('x-vercel-forwarded-for', ''));
            if ($vercelIp !== '') {
                $first = trim(explode(',', $vercelIp)[0]);
                if (filter_var($first, FILTER_VALIDATE_IP) !== false) {
                    return $first;
                }
            }
        }

        return (string) ($request->ip() ?? '0.0.0.0');
    }
}
