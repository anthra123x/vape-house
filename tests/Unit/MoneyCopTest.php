<?php

namespace Tests\Unit;

use App\Domains\Shared\Support\MoneyCop;
use PHPUnit\Framework\TestCase;

class MoneyCopTest extends TestCase
{
    public function test_should_format_colombian_pesos_with_dot_thousands_separator(): void
    {
        $this->assertSame('$68.000 COP', MoneyCop::format(68000));
        $this->assertSame('$1.250.000', MoneyCop::format(1250000, false));
        $this->assertSame('$0 COP', MoneyCop::format(-500));
    }
}

