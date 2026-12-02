<?php

namespace App\Domains\Promotions\DTOs;

use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

#[TypeScript]
class PromotionProgressData extends Data
{
    /**
     * @param  array<int, GiftRuleData>  $unlockedGifts
     */
    public function __construct(
        #[DataCollectionOf(GiftRuleData::class)]
        public array $unlockedGifts,
        public ?GiftRuleData $nextGift,
        public int $missingForNextGiftCop,
        public bool $requiresAccountForNextGift,
    ) {}
}

