<?php

namespace App\Providers;

use App\Domains\Cart\Services\CartService;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Domains\Payments\Gateways\SimulatedColombiaGateway;
use App\Domains\Shared\Support\StorefrontCache;
use App\Support\InertiaHttpGateway;
use Carbon\CarbonInterval;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Connection;
use Illuminate\Database\Eloquent\Model;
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

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(PaymentGatewayInterface::class, SimulatedColombiaGateway::class);
        $this->app->bind(Gateway::class, InertiaHttpGateway::class);
    }

    public function boot(): void
    {
        $this->configureTrustedProxies();
        $this->configureLazyLoadingVisibility();
        $this->configureSlowQueryLogging();

        if ($this->app->isProduction()) {
            URL::forceScheme('https');
        }

        $this->configureRoutePatterns();
        $this->configureRateLimiters();

        Event::listen(RequestHandled::class, static function (): void {
            StorefrontCache::flushMemory();
            CartService::flushMemory();
        });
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

    private function configureSlowQueryLogging(): void
    {
        $thresholdMs = max(50, (int) config('app.slow_query_ms', 250));

        DB::whenQueryingForLongerThan(
            CarbonInterval::milliseconds($thresholdMs),
            static function (Connection $connection, QueryExecuted $event): void {
                Log::warning('Slow database query detected', [
                    'connection' => $connection->getName(),
                    'time_ms' => round($event->time, 2),
                    'sql' => $event->sql,
                ]);
            }
        );
    }

    private function configureRoutePatterns(): void
    {
        foreach (['cartItem', 'address', 'order', 'variant', 'shippingRate', 'coupon', 'giftRule'] as $param) {
            Route::pattern($param, '[1-9][0-9]{0,17}');
        }
    }

    private function configureRateLimiters(): void
    {
        RateLimiter::for('coupon-apply', function (Request $request): Limit {
            $key = $request->user()?->id ? 'user:'.$request->user()->id : 'ip:'.$request->ip();

            return Limit::perMinute(10)->by($key);
        });

        RateLimiter::for('cart-write', function (Request $request): Limit {
            $key = $request->user()?->id ? 'user:'.$request->user()->id : 'ip:'.$request->ip();

            return Limit::perMinute(60)->by($key);
        });

        RateLimiter::for('checkout', function (Request $request): Limit {
            $key = $request->user()?->id ? 'user:'.$request->user()->id : 'ip:'.$request->ip();

            return Limit::perMinute(12)->by($key);
        });

        RateLimiter::for('age-verify', function (Request $request): Limit {
            return Limit::perMinute(30)->by('ip:'.$request->ip());
        });

        RateLimiter::for('auth-write', function (Request $request): Limit {
            return Limit::perMinute(15)->by('ip:'.$request->ip());
        });

        RateLimiter::for('webhooks', function (Request $request): Limit {
            return Limit::perMinute(120)->by('ip:'.$request->ip());
        });

        RateLimiter::for('login-ip', function (Request $request): Limit {
            return Limit::perMinute(30)->by('ip:'.$request->ip());
        });

        RateLimiter::for('storefront-read', function (Request $request): Limit {
            $key = $request->user()?->id ? 'user:'.$request->user()->id : 'ip:'.$request->ip();

            if ($request->filled('search')) {
                return Limit::perMinute(45)->by($key);
            }

            return Limit::perMinute(180)->by($key);
        });

        RateLimiter::for('account-read', function (Request $request): Limit {
            $key = $request->user()?->id ? 'user:'.$request->user()->id : 'ip:'.$request->ip();

            return Limit::perMinute(90)->by($key);
        });
    }
}
