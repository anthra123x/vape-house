<?php

namespace App\Domains\Payments\DTOs;

use App\Domains\Shared\Enums\PaymentStatus;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class PaymentInitResultData extends Data
{
    public function __construct(
        public string $provider,
        public string $reference,
        public PaymentStatus $status,
        public ?string $redirectUrl,
        public string $instructions,
        public bool $isSandbox = true,
    ) {}
}
