<?php

namespace App\Domains\Shared\Support;

use Closure;
use Illuminate\Contracts\Cache\Repository;
use Illuminate\Support\Facades\Cache;
use Throwable;

class StorefrontCache
{
    private const EPOCH_KEY = 'storefront:catalog_epoch';

    private const SCHEMA_VERSION = 's2';

    private const EPOCH_TTL_SECONDS = 86400;

    private static ?int $requestEpoch = null;

    /**
     * @var array<string, mixed>
     */
    private static array $requestItems = [];

    public static function epoch(): int
    {
        if (self::$requestEpoch !== null) {
            return self::$requestEpoch;
        }

        $epoch = (int) Cache::remember(
            self::EPOCH_KEY,
            self::EPOCH_TTL_SECONDS,
            static fn (): int => 1
        );

        return self::$requestEpoch = $epoch;
    }

    /**
     * Caches read-heavy storefront queries versioned by the catalog epoch using:
     * L0 per-request memoization -> L1 container shared APCu (when active) -> L2 default cache store.
     *
     * @template TReturn
     *
     * @param  Closure(): TReturn  $resolver
     * @return TReturn
     */
    public static function remember(string $key, int $ttlSeconds, Closure $resolver): mixed
    {
        $versionedKey = self::versionedKey($key);

        if (array_key_exists($versionedKey, self::$requestItems)) {
            return self::$requestItems[$versionedKey];
        }

        $l1 = self::l1Store();
        if ($l1 !== null) {
            try {
                $l1Value = $l1->get($versionedKey);
                if ($l1Value !== null) {
                    return self::$requestItems[$versionedKey] = $l1Value;
                }
            } catch (Throwable) {
                // Fall back to L2 store cleanly when APCu is unavailable
            }
        }

        $value = Cache::remember($versionedKey, $ttlSeconds, $resolver);

        if ($l1 !== null && $value !== null) {
            try {
                $l1->put($versionedKey, $value, $ttlSeconds);
            } catch (Throwable) {
                // Non-fatal L1 warm failure
            }
        }

        return self::$requestItems[$versionedKey] = $value;
    }

    public static function get(string $key): mixed
    {
        $versionedKey = self::versionedKey($key);

        if (array_key_exists($versionedKey, self::$requestItems)) {
            return self::$requestItems[$versionedKey];
        }

        $l1 = self::l1Store();
        if ($l1 !== null) {
            try {
                $l1Value = $l1->get($versionedKey);
                if ($l1Value !== null) {
                    return self::$requestItems[$versionedKey] = $l1Value;
                }
            } catch (Throwable) {
                // Ignore L1 failures and check L2
            }
        }

        $value = Cache::get($versionedKey);
        if ($value !== null) {
            if ($l1 !== null) {
                try {
                    $l1->put($versionedKey, $value, 180);
                } catch (Throwable) {
                    // Non-fatal
                }
            }

            return self::$requestItems[$versionedKey] = $value;
        }

        return null;
    }

    public static function put(string $key, mixed $value, int $ttlSeconds): void
    {
        $versionedKey = self::versionedKey($key);
        self::$requestItems[$versionedKey] = $value;

        $l1 = self::l1Store();
        if ($l1 !== null && $value !== null) {
            try {
                $l1->put($versionedKey, $value, $ttlSeconds);
            } catch (Throwable) {
                // Non-fatal
            }
        }

        Cache::put($versionedKey, $value, $ttlSeconds);
    }

    public static function invalidate(): void
    {
        $next = self::epoch() + 1;
        Cache::forever(self::EPOCH_KEY, $next);
        self::$requestEpoch = $next;
        self::$requestItems = [];
    }

    public static function flushMemory(): void
    {
        self::$requestEpoch = null;
        self::$requestItems = [];
    }

    private static function versionedKey(string $key): string
    {
        return 'storefront:'.self::SCHEMA_VERSION.':v'.self::epoch().":{$key}";
    }

    private static function l1Store(): ?Repository
    {
        $storeName = config('cache.storefront_l1');
        if (! is_string($storeName) || $storeName === '') {
            return null;
        }

        if ($storeName === 'apc' && (! function_exists('apcu_enabled') || ! apcu_enabled())) {
            return null;
        }

        if ($storeName === config('cache.default')) {
            return null;
        }

        return Cache::store($storeName);
    }
}
