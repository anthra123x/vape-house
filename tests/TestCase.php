<?php

namespace Tests;

use App\Domains\Cart\Services\CartService;
use App\Domains\Shared\Support\StorefrontCache;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        $this->guardAgainstRemoteDatabase();
        parent::setUp();
        StorefrontCache::flushMemory();
        CartService::flushMemory();
    }

    private function guardAgainstRemoteDatabase(): void
    {
        $connection = (string) (getenv('DB_CONNECTION') ?: ($_ENV['DB_CONNECTION'] ?? 'pgsql'));
        $allowedLocalHosts = ['127.0.0.1', 'localhost', '::1', 'postgres', 'db', 'sqlite', ':memory:'];

        $url = getenv('DB_URL') ?: getenv('DATABASE_URL') ?: ($_ENV['DB_URL'] ?? $_ENV['DATABASE_URL'] ?? '');
        if (is_string($url) && trim($url) !== '') {
            $parsedHost = (string) (parse_url($url, PHP_URL_HOST) ?? '');
            if (! in_array(strtolower($parsedHost), $allowedLocalHosts, true)) {
                throw new RuntimeException("Refusing to run RefreshDatabase test suite against remote DB_URL host [{$parsedHost}].");
            }
        }

        $host = (string) (getenv('DB_HOST') ?: ($_ENV['DB_HOST'] ?? '127.0.0.1'));
        if ($connection !== 'sqlite' && ! in_array(strtolower($host), $allowedLocalHosts, true)) {
            throw new RuntimeException("Refusing to run RefreshDatabase test suite against non-local DB_HOST [{$host}].");
        }
    }
}
