<?php

namespace App\Http\Support;

class RequestTelemetry
{
    private static int $dbQueries = 0;

    private static float $dbTimeMs = 0.0;

    private static float $ssrTimeMs = 0.0;

    private static bool $ssrDispatched = false;

    private static bool $ssrFallback = false;

    public static function reset(): void
    {
        self::$dbQueries = 0;
        self::$dbTimeMs = 0.0;
        self::$ssrTimeMs = 0.0;
        self::$ssrDispatched = false;
        self::$ssrFallback = false;
    }

    public static function recordQuery(float $timeMs): void
    {
        self::$dbQueries++;
        self::$dbTimeMs += max(0.0, $timeMs);
    }

    public static function recordSsrDispatch(float $timeMs, bool $fallback = false): void
    {
        self::$ssrDispatched = true;
        self::$ssrTimeMs += max(0.0, $timeMs);
        if ($fallback) {
            self::$ssrFallback = true;
        }
    }

    /**
     * @return array{
     *   db_queries: int,
     *   db_ms: int,
     *   ssr_ms: int,
     *   ssr_dispatched: bool,
     *   ssr_fallback: bool
     * }
     */
    public static function snapshot(): array
    {
        return [
            'db_queries' => self::$dbQueries,
            'db_ms' => (int) round(self::$dbTimeMs),
            'ssr_ms' => (int) round(self::$ssrTimeMs),
            'ssr_dispatched' => self::$ssrDispatched,
            'ssr_fallback' => self::$ssrFallback,
        ];
    }
}
