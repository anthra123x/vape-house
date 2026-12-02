<?php

namespace App\Domains\Shared\Enums;

use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
enum DiscountType: string
{
    case Percentage = 'percentage';
    case FixedCop = 'fixed_cop';
    case FreeShipping = 'free_shipping';
}

