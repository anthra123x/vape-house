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

    /** @var array<int, string> */
    private const TRACKING_QUERY_PARAMS = [
        'fbclid',
        'gclid',
        'gbraid',
        'wbraid',
        'dclid',
        'ttclid',
        'msclkid',
        'mc_cid',
        'mc_eid',
        'igshid',
        '_ga',
        '_gl',
        'yclid',
        'ref',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        if ($this->isStatelessCandidate($request)) {
            if ($redirect = $this->canonicalizeTrackingRedirect($request)) {
                return $redirect;
            }

            $request->attributes->set(self::REQUEST_ATTR_STATELESS, true);

            /** @var Response $response */
            $response = $next($request);

            return $this->applyPublicEdgeCacheHeaders($request, $response);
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
            if (str_starts_with($cookieName, 'remember_')) {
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

    private function canonicalizeTrackingRedirect(Request $request): ?Response
    {
        $query = $request->query();
        if ($query === []) {
            return null;
        }

        $filtered = [];
        $stripped = false;

        foreach ($query as $key => $value) {
            $normalized = strtolower((string) $key);
            if (str_starts_with($normalized, 'utm_') || in_array($normalized, self::TRACKING_QUERY_PARAMS, true)) {
                $stripped = true;

                continue;
            }

            $filtered[$key] = $value;
        }

        if (! $stripped) {
            return null;
        }

        $base = $request->url();
        $canonicalUrl = $filtered === [] ? $base : $base.'?'.http_build_query($filtered);

        if ($canonicalUrl === $request->fullUrl()) {
            return null;
        }

        $response = redirect()->away($canonicalUrl, 301);
        $response->headers->remove('Pragma');
        $response->headers->remove('Expires');
        $response->headers->set('Cache-Control', 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800');
        $response->headers->set('Vary', 'Accept-Encoding');

        return $response;
    }

    private function applyPublicEdgeCacheHeaders(Request $request, Response $response): Response
    {
        if ($response->getStatusCode() === 200 && $response->headers->getCookies() === []) {
            $isLegal = $request->routeIs('legal.*');
            $ttl = $isLegal
                ? (int) config('store.edge_cache.legal_ttl_seconds', 3600)
                : (int) config('store.edge_cache.ttl_seconds', 300);
            $swr = $isLegal
                ? (int) config('store.edge_cache.legal_swr_seconds', 86400)
                : (int) config('store.edge_cache.swr_seconds', 900);

            $response->headers->remove('Pragma');
            $response->headers->remove('Expires');
            $response->headers->set('Cache-Control', "public, max-age=0, s-maxage={$ttl}, stale-while-revalidate={$swr}");
            $response->headers->set('Vercel-Cache-Tag', implode(',', $this->resolveCacheTags($request)));
        } else {
            $response->headers->set('Cache-Control', 'no-cache, private');
        }

        $this->ensureVaryWithoutCookie($response);

        return $response;
    }

    /**
     * @return array<int, string>
     */
    private function resolveCacheTags(Request $request): array
    {
        $tags = ['storefront'];

        if ($request->routeIs('home')) {
            $tags[] = 'storefront:home';
        } elseif ($request->routeIs('catalog.index')) {
            $tags[] = 'storefront:catalog';
        } elseif ($request->routeIs('catalog.show')) {
            $tags[] = 'storefront:product';
            $slug = (string) $request->route('slug', '');
            if ($slug !== '') {
                $tags[] = 'storefront:product:'.substr($slug, 0, 80);
            }
        } elseif ($request->routeIs('legal.*')) {
            $tags[] = 'storefront:legal';
        }

        return $tags;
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
