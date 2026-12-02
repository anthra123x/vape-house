<?php

namespace App\Domains\Promotions\DTOs;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class CouponEvaluationData extends Data
{
    public function __construct(
        public int $couponId,
        public string $code,
        public string $name,
        public int $discountCop,
        public bool $freeShipping,
    ) {}
}

