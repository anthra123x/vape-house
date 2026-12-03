<?php

use App\Domains\Shared\Exceptions\DomainException;
use App\Http\Middleware\EnsureAdmin;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\OptionalStorefrontSessionMiddleware;
use App\Http\Middleware\RequestContextMiddleware;
use App\Http\Middleware\SecurityHeadersMiddleware;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Routing\Middleware\ThrottleRequestsWithRedis;
use Sentry\Laravel\Integration;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->prepend(RequestContextMiddleware::class);
        $middleware->append(SecurityHeadersMiddleware::class);

        $middleware->web(append: [
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::using(3),
        ]);

        $middleware->prependToPriorityList(ThrottleRequests::class, OptionalStorefrontSessionMiddleware::class);
        $middleware->prependToPriorityList(ThrottleRequestsWithRedis::class, OptionalStorefrontSessionMiddleware::class);

        $middleware->alias([
            'admin' => EnsureAdmin::class,
        ]);

        $middleware->validateCsrfTokens(except: [
            'webhooks/pagos',
            'internal/queue/drain',
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        Integration::handles($exceptions);
        $exceptions->render(function (DomainException $e, Request $request) {
            if (($request->expectsJson() || $request->is('webhooks/*')) && ! $request->header('X-Inertia')) {
                return response()->json([
                    'message' => $e->getMessage(),
                    'errors' => [$e->errorKey => [$e->getMessage()]],
                ], $e->statusCode);
            }

            return back()->withErrors([
                $e->errorKey => $e->getMessage(),
            ]);
        });

        $exceptions->render(function (QueryException $e, Request $request) {
            if (app()->hasDebugModeEnabled()) {
                return null;
            }

            if (($request->expectsJson() || $request->is('webhooks/*')) && ! $request->header('X-Inertia')) {
                return response()->json([
                    'message' => 'No se pudo procesar la operación solicitada.',
                ], 500);
            }

            return response(
                '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>500 | Error interno</title></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0a0a;color:#f4f4ef;font-family:system-ui,-apple-system,sans-serif;padding:2rem"><main style="max-width:34rem;border:1px solid #2a2a28;padding:2rem;background:#111110"><h1 style="margin:0 0 .75rem;font-size:1.25rem;letter-spacing:.04em;text-transform:uppercase">500 · Error interno</h1><p style="margin:0;color:#b8b8b0;line-height:1.5">No se pudo procesar la operación solicitada. Intenta de nuevo en unos momentos.</p></main></body></html>',
                500,
                ['Content-Type' => 'text/html; charset=UTF-8']
            );
        });
    })->create();
