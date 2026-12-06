<?php

namespace App\Domains\Shared\Support;

use Closure;
use Illuminate\Contracts\Cache\LockProvider;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Contracts\Cache\Repository;
use Illuminate\Support\Facades\Cache;
use Throwable;

class StorefrontCache
{
    private const SCHEMA_VERSION = 's3';

    private const EPOCH_TTL_SECONDS = 86400;

    private const L1_EPOCH_TTL_SECONDS = 4;

    /**
     * Domain-scoped invalidation keys so stock updates never flush shipping,
     * promotions, or static taxonomy caches.
     *
     * @var array<string, string>
     */
    private const DOMAIN_EPOCH_KEYS = [
        'catalog' => 'storefront:catalog_epoch',
        'catalog_meta' => 'storefront:catalog_meta_epoch',
        'shipping' => 'storefront:shipping_epoch',
        'promotions' => 'storefront:promotions_epoch',
        'home' => 'storefront:home_epoch',
        'admin' => 'storefront:admin_epoch',
    ];

    /**
     * @var array<string, int>
     */
    private static array $requestEpochs = [];

    /**
     * @var array<string, mixed>
     */
    private static array $requestItems = [];

    public static function epoch(string $domain = 'catalog'): int
    {
        $domain = self::normalizeDomain($domain);

        if (array_key_exists($domain, self::$requestEpochs)) {
            return self::$requestEpochs[$domain];
        }

        $epochKey = self::DOMAIN_EPOCH_KEYS[$domain];
        $l1 = self::l1Store();

        if ($l1 !== null) {
            try {
                $l1Epoch = $l1->get($epochKey);
                if (is_numeric($l1Epoch) && (int) $l1Epoch > 0) {
                    return self::$requestEpochs[$domain] = (int) $l1Epoch;
                }
            } catch (Throwable) {
                // Fall back to L2 store cleanly when APCu is unavailable
            }
        }

        $epoch = (int) Cache::remember(
            $epochKey,
            self::EPOCH_TTL_SECONDS,
            static fn (): int => 1
        );

        if ($l1 !== null) {
            try {
                $l1->put($epochKey, $epoch, self::L1_EPOCH_TTL_SECONDS);
            } catch (Throwable) {
                // Non-fatal L1 warm failure
            }
        }

        return self::$requestEpochs[$domain] = max(1, $epoch);
    }

    /**
     * Caches read-heavy storefront queries versioned by domain epoch:
     * L0 per-request memo -> L1 container APCu (with micro-cached epoch) -> L2 default store.
     *
     * @template TReturn
     *
     * @param  Closure(): TReturn  $resolver
     * @return TReturn
     */
    public static function remember(string $key, int $ttlSeconds, Closure $resolver, ?string $domain = null, bool $withLock = true): mixed
    {
        $resolvedDomain = $domain ?? self::inferDomain($key);
        $versionedKey = self::versionedKey($key, $resolvedDomain);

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

        $l2Value = Cache::get($versionedKey);
        if ($l2Value !== null) {
            self::warmL1($l1, $versionedKey, $l2Value, $ttlSeconds);

            return self::$requestItems[$versionedKey] = $l2Value;
        }

        if (! $withLock) {
            $value = $resolver();
            if ($value !== null) {
                Cache::put($versionedKey, $value, $ttlSeconds);
                self::warmL1($l1, $versionedKey, $value, $ttlSeconds);
            }

            return self::$requestItems[$versionedKey] = $value;
        }

        $value = self::resolveWithStampedeLock($versionedKey, $ttlSeconds, $resolver, $l1);

        return self::$requestItems[$versionedKey] = $value;
    }

    /**
     * Prevents cache stampedes on cold keys using distributed double-checked locking.
     *
     * @template TReturn
     *
     * @param  Closure(): TReturn  $resolver
     * @return TReturn
     */
    private static function resolveWithStampedeLock(
        string $versionedKey,
        int $ttlSeconds,
        Closure $resolver,
        ?Repository $l1,
    ): mixed {
        $lockStoreName = config('cache.storefront_lock_store');
        $lockStore = (is_string($lockStoreName) && $lockStoreName !== '' ? Cache::store($lockStoreName) : Cache::store())->getStore();

        if (! $lockStore instanceof LockProvider) {
            $fresh = $resolver();
            if ($fresh !== null) {
                Cache::put($versionedKey, $fresh, $ttlSeconds);
                self::warmL1($l1, $versionedKey, $fresh, $ttlSeconds);
            }

            return $fresh;
        }

        try {
            return $lockStore->lock("lock:{$versionedKey}", 10)->block(3, static function () use (
                $versionedKey,
                $ttlSeconds,
                $resolver,
                $l1,
            ) {
                if ($l1 !== null) {
                    try {
                        $l1Value = $l1->get($versionedKey);
                        if ($l1Value !== null) {
                            return $l1Value;
                        }
                    } catch (Throwable) {
                        // Continue to L2 check
                    }
                }

                $l2Value = Cache::get($versionedKey);
                if ($l2Value !== null) {
                    self::warmL1($l1, $versionedKey, $l2Value, $ttlSeconds);

                    return $l2Value;
                }

                $fresh = $resolver();
                if ($fresh !== null) {
                    Cache::put($versionedKey, $fresh, $ttlSeconds);
                    self::warmL1($l1, $versionedKey, $fresh, $ttlSeconds);
                }

                return $fresh;
            });
        } catch (LockTimeoutException|Throwable) {
            $fallback = Cache::get($versionedKey);
            if ($fallback !== null) {
                self::warmL1($l1, $versionedKey, $fallback, $ttlSeconds);

                return $fallback;
            }

            $fresh = $resolver();
            if ($fresh !== null) {
                Cache::put($versionedKey, $fresh, $ttlSeconds);
                self::warmL1($l1, $versionedKey, $fresh, $ttlSeconds);
            }

            return $fresh;
        }
    }

    private static function warmL1(?Repository $l1, string $versionedKey, mixed $value, int $ttlSeconds): void
    {
        if ($l1 === null || $value === null) {
            return;
        }

        try {
            $l1->put($versionedKey, $value, $ttlSeconds);
        } catch (Throwable) {
            // Non-fatal L1 warm failure
        }
    }

    public static function get(string $key, ?string $domain = null): mixed
    {
        $resolvedDomain = $domain ?? self::inferDomain($key);
        $versionedKey = self::versionedKey($key, $resolvedDomain);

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

    public static function put(string $key, mixed $value, int $ttlSeconds, ?string $domain = null): void
    {
        $resolvedDomain = $domain ?? self::inferDomain($key);
        $versionedKey = self::versionedKey($key, $resolvedDomain);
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

    public static function invalidate(?string $domain = null): void
    {
        self::invalidateMany($domain === null ? array_keys(self::DOMAIN_EPOCH_KEYS) : [$domain]);
    }

    /**
     * Invalidate one or more domain caches atomically and batch edge purge tags once.
     *
     * @param  array<int, string>  $domains
     */
    public static function invalidateMany(array $domains): void
    {
        $expanded = [];

        foreach ($domains as $domain) {
            $normalized = self::normalizeDomain($domain);
            $expanded[] = $normalized;

            if (in_array($normalized, ['catalog', 'catalog_meta', 'shipping', 'promotions'], true)) {
                $expanded[] = 'home';
                $expanded[] = 'admin';
            }
        }

        $uniqueDomains = array_values(array_unique($expanded));
        if ($uniqueDomains === []) {
            return;
        }

        $l1 = self::l1Store();

        foreach ($uniqueDomains as $target) {
            $epochKey = self::DOMAIN_EPOCH_KEYS[$target];

            // Ensure epoch key exists before atomic increment so concurrent purchases never lose updates.
            Cache::add($epochKey, 1, self::EPOCH_TTL_SECONDS);
            $next = Cache::increment($epochKey);

            if (! is_int($next) || $next <= 1) {
                $next = self::epoch($target) + 1;
                Cache::put($epochKey, $next, self::EPOCH_TTL_SECONDS);
            }

            self::$requestEpochs[$target] = $next;

            if ($l1 !== null) {
                try {
                    $l1->put($epochKey, $next, self::L1_EPOCH_TTL_SECONDS);
                } catch (Throwable) {
                    // Non-fatal L1 refresh
                }
            }
        }

        self::$requestItems = [];
        VercelEdgeCachePurger::invalidateDomains($uniqueDomains);
    }

    public static function flushMemory(): void
    {
        self::$requestEpochs = [];
        self::$requestItems = [];
        VercelEdgeCachePurger::flushMemory();
    }

    private static function versionedKey(string $key, string $domain): string
    {
        return 'storefront:'.self::SCHEMA_VERSION.":{$domain}:v".self::epoch($domain).":{$key}";
    }

    private static function inferDomain(string $key): string
    {
        if (str_starts_with($key, 'shipping:')) {
            return 'shipping';
        }

        if (str_starts_with($key, 'coupons:') || str_starts_with($key, 'gifts:')) {
            return 'promotions';
        }

        if ($key === 'categories' || $key === 'brands') {
            return 'catalog_meta';
        }

        if (str_starts_with($key, 'home:')) {
            return 'home';
        }

        if (str_starts_with($key, 'admin:')) {
            return 'admin';
        }

        return 'catalog';
    }

    private static function normalizeDomain(string $domain): string
    {
        return array_key_exists($domain, self::DOMAIN_EPOCH_KEYS) ? $domain : 'catalog';
    }

    private static function l1Store(): ?Repository
    {
        $storeName = config('cache.storefront_l1');
        if (! is_string($storeName) || $storeName === '') {
            return null;
        }

        try {
            return Cache::store($storeName);
        } catch (Throwable) {
            return null;
        }
    }
}
