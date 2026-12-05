<?php

namespace App\Http\Middleware;

use App\Http\Support\RequestTelemetry;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Sentry\State\Scope;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class RequestContextMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        RequestTelemetry::reset();

        $incomingId = $request->header('X-Request-Id');
        $requestId = is_string($incomingId) && preg_match('/^[A-Za-z0-9._-]{8,64}$/', $incomingId) === 1
            ? $incomingId
            : (string) Str::uuid();

        $request->attributes->set('request_id', $requestId);

        Log::shareContext([
            'request_id' => $requestId,
            'method' => $request->method(),
            'path' => $request->path(),
        ]);

        $this->configureSentryScope($request, $requestId);

        $startedAt = hrtime(true);

        /** @var Response $response */
        $response = $next($request);

        $telemetry = RequestTelemetry::snapshot();
        $durationMs = (int) round((hrtime(true) - $startedAt) / 1_000_000);
        $dbMs = $telemetry['db_ms'];
        $ssrMs = $telemetry['ssr_ms'];
        $phpMs = max(0, $durationMs - $dbMs - $ssrMs);
        $slowThresholdMs = max(100, (int) config('app.slow_request_ms', 1000));

        $status = $response->getStatusCode();
        $stateless = $request->attributes->get(OptionalStorefrontSessionMiddleware::REQUEST_ATTR_STATELESS) === true;

        $timingContext = [
            'request_id' => $requestId,
            'status' => $status,
            'duration_ms' => $durationMs,
            'php_ms' => $phpMs,
            'db_ms' => $dbMs,
            'db_queries' => $telemetry['db_queries'],
            'ssr_ms' => $ssrMs,
            'ssr_fallback' => $telemetry['ssr_fallback'],
            'route' => $request->route()?->getName(),
            'stateless' => $stateless,
        ];

        if ($status >= 500 || $status === 429) {
            Log::warning('HTTP response error or rate limit status', $timingContext);
        } elseif ($durationMs >= $slowThresholdMs) {
            Log::warning('Slow HTTP request detected', $timingContext);
        }

        $response->headers->set('X-Request-Id', $requestId);
        $response->headers->set('X-Request-Duration', (string) $durationMs);
        $response->headers->set(
            'Server-Timing',
            sprintf('app;dur=%d, db;dur=%d, ssr;dur=%d, total;dur=%d', $phpMs, $dbMs, $ssrMs, $durationMs)
        );

        return $response;
    }

    private function configureSentryScope(Request $request, string $requestId): void
    {
        if (! app()->bound('sentry')) {
            return;
        }

        try {
            \Sentry\configureScope(function (Scope $scope) use ($request, $requestId): void {
                $scope->setTag('request_id', $requestId);

                if ($routeName = $request->route()?->getName()) {
                    $scope->setTag('route', $routeName);
                }

                if ($user = $request->user()) {
                    $scope->setUser([
                        'id' => (string) $user->getAuthIdentifier(),
                    ]);
                }
            });
        } catch (Throwable) {
            // Telemetry must never break HTTP request execution
        }
    }
}
