<?php

namespace App\Domains\Shared\Enums;

use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
enum ProductType: string
{
    case Disposable = 'disposable';
    case PodSystem = 'pod_system';
    case ELiquid = 'e_liquid';
    case Accessory = 'accessory';

    public function label(): string
    {
        return match ($this) {
            self::Disposable => 'Desechables',
            self::PodSystem => 'Pod Systems',
            self::ELiquid => 'Sales & E-Liquids',
            self::Accessory => 'Accesorios & Coils',
        };
    }
}

