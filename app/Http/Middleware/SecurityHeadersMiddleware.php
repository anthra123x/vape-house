<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeadersMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $isViteHot = file_exists(public_path('hot'));
        // Production HTML carries zero inline scripts; reserve CSP nonces for Vite HMR dev so edge-cached HTML never freezes a shared nonce.
        $nonce = $isViteHot ? Vite::useCspNonce() : null;

        /** @var Response $response */
        $response = $next($request);

        if (function_exists('header_remove')) {
            @header_remove('X-Powered-By');
        }
        $response->headers->remove('X-Powered-By');
        $response->headers->remove('Server');

        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
        $response->headers->set('Cross-Origin-Opener-Policy', 'same-origin');
        $response->headers->set('X-Permitted-Cross-Domain-Policies', 'none');

        if ($request->isSecure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        if (! $response->headers->has('Content-Security-Policy')) {
            $response->headers->set('Content-Security-Policy', $this->buildCsp($isViteHot, $nonce));
        }

        return $response;
    }

    private function buildCsp(bool $isViteHot, ?string $nonce): string
    {
        $hotHttp = '';
        $hotWs = '';

        if ($isViteHot) {
            $rawHot = trim((string) @file_get_contents(public_path('hot')));
            $hotOrigin = $rawHot !== '' ? $rawHot : 'http://127.0.0.1:5174';
            $wsOrigin = preg_replace('/^http(s?):/', 'ws$1:', $hotOrigin) ?: 'ws://127.0.0.1:5174';
            $hotHttp = " {$hotOrigin} http://localhost:5173 http://127.0.0.1:5173 http://localhost:5174 http://127.0.0.1:5174";
            $hotWs = " {$wsOrigin} ws://localhost:5173 ws://127.0.0.1:5173 ws://localhost:5174 ws://127.0.0.1:5174";
        }

        $nonceDirective = $nonce !== null && $nonce !== '' ? " 'nonce-{$nonce}'" : '';

        return implode('; ', [
            "default-src 'self'",
            "base-uri 'self'",
            "object-src 'none'",
            "frame-ancestors 'none'",
            "form-action 'self'",
            "script-src 'self'{$nonceDirective}{$hotHttp}",
            "style-src 'self' 'unsafe-inline'{$hotHttp}",
            "font-src 'self' data:",
            "img-src 'self' data: blob: https:",
            "connect-src 'self'{$hotHttp}{$hotWs}",
        ]);
    }
}
