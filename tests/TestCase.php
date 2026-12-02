<?php

namespace Tests;

use App\Domains\Cart\Services\CartService;
use App\Domains\Shared\Support\StorefrontCache;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        StorefrontCache::flushMemory();
        CartService::flushMemory();
    }
}
