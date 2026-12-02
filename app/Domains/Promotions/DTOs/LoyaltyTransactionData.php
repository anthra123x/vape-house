<?php

namespace App\Domains\Promotions\DTOs;

use App\Domains\Promotions\Models\LoyaltyTransaction;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class LoyaltyTransactionData extends Data
{
    public function __construct(
        public int $id,
        public int $pointsDelta,
        public string $description,
        public string $createdAt,
    ) {}

    public static function fromModel(LoyaltyTransaction $tx): self
    {
        return new self(
            id: $tx->id,
            pointsDelta: $tx->points_delta,
            description: $tx->description,
            createdAt: $tx->created_at->toIso8601String(),
        );
    }
}

