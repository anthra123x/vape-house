<?php

namespace App\Domains\Shared\Support;

use Closure;
use Illuminate\Support\Facades\Cache;

class StorefrontCache
{
    private const EPOCH_KEY = 'storefront:catalog_epoch';

    private const EPOCH_TTL_SECONDS = 86400;

    public static function epoch(): int
    {
        return (int) Cache::remember(
            self::EPOCH_KEY,
            self::EPOCH_TTL_SECONDS,
            static fn (): int => 1
        );
    }

    /**
     * Caches read-heavy storefront queries versioned by the catalog epoch so any
     * catalog, stock, promotion, or shipping mutation invalidates reads immediately.
     *
     * @template TReturn
     *
     * @param  Closure(): TReturn  $resolver
     * @return TReturn
     */
    public static function remember(string $key, int $ttlSeconds, Closure $resolver): mixed
    {
        $epoch = self::epoch();

        return Cache::remember("storefront:v{$epoch}:{$key}", $ttlSeconds, $resolver);
    }

    public static function invalidate(): void
    {
        $next = self::epoch() + 1;
        Cache::forever(self::EPOCH_KEY, $next);
    }
}
