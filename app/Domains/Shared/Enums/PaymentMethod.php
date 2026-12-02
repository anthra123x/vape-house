<?php

namespace App\Domains\Shared\Enums;

use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
enum PaymentMethod: string
{
    case WompiPse = 'wompi_pse';
    case NequiDaviplata = 'nequi_daviplata';
    case MercadoPago = 'mercadopago';
    case Contraentrega = 'contraentrega';

    public function label(): string
    {
        return match ($this) {
            self::WompiPse => 'Wompi / PSE / Tarjeta',
            self::NequiDaviplata => 'Nequi / Daviplata',
            self::MercadoPago => 'MercadoPago Colombia',
            self::Contraentrega => 'Pago contraentrega',
        };
    }
}

