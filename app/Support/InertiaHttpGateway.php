<?php

namespace App\Support;

use App\Http\Support\RequestTelemetry;
use Exception;
use Illuminate\Http\Client\StrayRequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Inertia\Ssr\HttpGateway;
use Inertia\Ssr\Response;

class InertiaHttpGateway extends HttpGateway
{
    /**
     * Dispatch the Inertia page to the SSR engine with a tight timeout and structured fallback logging.
     *
     * @param  array<string, mixed>  $page
     */
    public function dispatch(array $page): ?Response
    {
        if (! $this->shouldDispatch()) {
            return null;
        }

        $startedAt = hrtime(true);

        try {
            $response = Http::connectTimeout(0.5)
                ->timeout(2.0)
                ->post($this->getUrl('/render'), $page)
                ->throw()
                ->json();
        } catch (Exception $e) {
            RequestTelemetry::recordSsrDispatch((hrtime(true) - $startedAt) / 1_000_000, fallback: true);

            if ($e instanceof StrayRequestException) {
                throw $e;
            }

            Log::warning('Inertia SSR dispatch failed; falling back to client rendering', [
                'component' => $page['component'] ?? null,
                'url' => $page['url'] ?? null,
                'error' => $e->getMessage(),
            ]);

            return null;
        }

        $elapsedMs = (hrtime(true) - $startedAt) / 1_000_000;

        if (! is_array($response) || ! isset($response['head'], $response['body'])) {
            RequestTelemetry::recordSsrDispatch($elapsedMs, fallback: true);

            return null;
        }

        RequestTelemetry::recordSsrDispatch($elapsedMs, fallback: false);

        return new Response(
            implode("\n", $response['head']),
            (string) $response['body']
        );
    }

    public function isHealthy(): bool
    {
        try {
            return Http::connectTimeout(0.5)
                ->timeout(1.0)
                ->get($this->getUrl('/health'))
                ->successful();
        } catch (Exception $e) {
            if ($e instanceof StrayRequestException) {
                throw $e;
            }

            return false;
        }
    }
}
