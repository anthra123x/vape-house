<?php

namespace App\Domains\Shared\Enums;

use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
enum InventoryMovementType: string
{
    case In = 'in';
    case Out = 'out';
    case Reservation = 'reservation';
    case Release = 'release';
    case Adjustment = 'adjustment';
}

