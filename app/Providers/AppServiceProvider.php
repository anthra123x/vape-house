<?php

namespace App\Providers;

use App\Domains\Cart\Services\CartService;
use App\Domains\Payments\Contracts\PaymentGatewayInterface;
use App\Domains\Payments\Gateways\SimulatedColombiaGateway;
use App\Domains\Shared\Support\StorefrontCache;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Http\Events\RequestHandled;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(PaymentGatewayInterface::class, SimulatedColombiaGateway::class);
    }

    public function boot(): void
    {
        Model::preventLazyLoading(! $this->app->isProduction());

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
