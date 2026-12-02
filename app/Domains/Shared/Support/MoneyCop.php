<?php

namespace App\Domains\Shared\Support;

final class MoneyCop
{
    public static function format(int $amountCop, bool $withCurrency = true): string
    {
        $formatted = '$'.number_format(max(0, $amountCop), 0, ',', '.');

        return $withCurrency ? "{$formatted} COP" : $formatted;
    }

    /**
     * Splits a gross retail COP amount (IVA included) into taxable base and IVA amount.
     *
     * @return array{baseCop: int, ivaCop: int, rate: int}
     */
    public static function splitIncludedIva(int $grossCop, ?int $rate = null): array
    {
        $effectiveRate = max(0, min(50, $rate ?? (int) config('store.legal.iva_rate', 19)));
        $safeGross = max(0, $grossCop);

        if ($effectiveRate === 0 || $safeGross === 0) {
            return [
                'baseCop' => $safeGross,
                'ivaCop' => 0,
                'rate' => $effectiveRate,
            ];
        }

        $baseCop = (int) round(($safeGross * 100) / (100 + $effectiveRate));
        $ivaCop = max(0, $safeGross - $baseCop);

        return [
            'baseCop' => $baseCop,
            'ivaCop' => $ivaCop,
            'rate' => $effectiveRate,
        ];
    }
}
