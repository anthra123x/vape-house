<?php

namespace App\Http\Middleware;

use App\Domains\Cart\Services\CartService;
use App\Http\Support\StorefrontStateCookies;
use Closure;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Http\Request;
use Illuminate\Pipeline\Pipeline;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Auth;
use Illuminate\View\Middleware\ShareErrorsFromSession;
use Symfony\Component\HttpFoundation\Response;

class OptionalStorefrontSessionMiddleware
{
    public const REQUEST_ATTR_STATELESS = 'storefront_stateless';

    public function handle(Request $request, Closure $next): Response
    {
        if ($this->isStatelessCandidate($request)) {
            $request->attributes->set(self::REQUEST_ATTR_STATELESS, true);

            /** @var Response $response */
            $response = $next($request);

            return $this->applyPublicEdgeCacheHeaders($response);
        }

        $request->attributes->set(self::REQUEST_ATTR_STATELESS, false);

        /** @var Response $response */
        $response = (new Pipeline(app()))
            ->send($request)
            ->through([
                EncryptCookies::class,
                AddQueuedCookiesToResponse::class,
                StartSession::class,
                ShareErrorsFromSession::class,
                ValidateCsrfToken::class,
            ])
            ->then($next);

        $response->headers->set('Cache-Control', 'no-cache, private');
        $this->ensureVaryWithoutCookie($response);

        return $response;
    }

    private function isStatelessCandidate(Request $request): bool
    {
        if (! $request->isMethod('GET') && ! $request->isMethod('HEAD')) {
            return false;
        }

        if (
            $request->header('X-Inertia')
            || $request->header('X-Inertia-Partial-Component')
            || $request->header('X-Inertia-Partial-Data')
        ) {
            return false;
        }

        if (Auth::guard()->hasUser() || $request->hasSession() || $this->hasActiveUnitTestSession()) {
            return false;
        }

        $sessionCookie = (string) config('session.cookie', 'laravel_session');
        $stateCookies = [
            $sessionCookie,
            'vaprz_session',
            'XSRF-TOKEN',
            CartService::COOKIE_NAME,
            'vaprz_age_18',
            StorefrontStateCookies::HAS_STATE_COOKIE,
            StorefrontStateCookies::AGE_HINT_COOKIE,
        ];

        foreach ($stateCookies as $cookieName) {
            if ($cookieName !== '' && $request->cookies->has($cookieName)) {
                return false;
            }
        }

        foreach (array_keys($request->cookies->all()) as $cookieName) {
            if (is_string($cookieName) && str_starts_with($cookieName, 'remember_')) {
                return false;
            }
        }

        return true;
    }

    private function hasActiveUnitTestSession(): bool
    {
        if (! app()->runningUnitTests() || ! app()->bound('session')) {
            return false;
        }

        $session = app('session');

        return $session->isStarted() || $session->all() !== [];
    }

    private function applyPublicEdgeCacheHeaders(Response $response): Response
    {
        if ($response->getStatusCode() === 200 && $response->headers->getCookies() === []) {
            $response->headers->remove('Pragma');
            $response->headers->remove('Expires');
            $response->headers->set('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
        } else {
            $response->headers->set('Cache-Control', 'no-cache, private');
        }

        $this->ensureVaryWithoutCookie($response);

        return $response;
    }

    private function ensureVaryWithoutCookie(Response $response): void
    {
        $existing = array_filter(array_map('trim', explode(',', (string) $response->headers->get('Vary', ''))));
        $filtered = array_filter($existing, static fn (string $header): bool => strcasecmp($header, 'Cookie') !== 0);

        foreach (['Accept-Encoding', 'X-Inertia'] as $required) {
            $alreadyPresent = false;
            foreach ($filtered as $item) {
                if (strcasecmp($item, $required) === 0) {
                    $alreadyPresent = true;
                    break;
                }
            }
            if (! $alreadyPresent) {
                $filtered[] = $required;
            }
        }

        $response->headers->set('Vary', implode(', ', $filtered));
    }
}
