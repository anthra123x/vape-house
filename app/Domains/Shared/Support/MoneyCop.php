<?php

namespace App\Domains\Shared\Support;

final class MoneyCop
{
    public static function format(int $amountCop, bool $withCurrency = true): string
    {
        $formatted = '$'.number_format(max(0, $amountCop), 0, ',', '.');

        return $withCurrency ? "{$formatted} COP" : $formatted;
    }
}

