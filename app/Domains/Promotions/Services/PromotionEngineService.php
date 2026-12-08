<?php

namespace App\Domains\Promotions\Services;

use App\Domains\Promotions\DTOs\CouponData;
use App\Domains\Promotions\DTOs\CouponEvaluationData;
use App\Domains\Promotions\DTOs\GiftRuleData;
use App\Domains\Promotions\DTOs\LoyaltyTransactionData;
use App\Domains\Promotions\DTOs\PromotionProgressData;
use App\Domains\Promotions\Exceptions\InvalidCouponException;
use App\Domains\Promotions\Models\Coupon;
use App\Domains\Promotions\Models\CouponRedemption;
use App\Domains\Promotions\Models\GiftRule;
use App\Domains\Promotions\Models\LoyaltyTransaction;
use App\Domains\Shared\Enums\DiscountType;
use App\Domains\Shared\Support\MoneyCop;
use App\Domains\Shared\Support\StorefrontCache;
use App\Models\User;
use Illuminate\Support\Collection;

class PromotionEngineService
{
    public function promotionsEnabled(): bool
    {
        return (bool) config('store.promotions_enabled', true);
    }

    public function findUsableCoupon(string $rawCode, int $subtotalCop, ?User $user, bool $throwOnInvalid = true): ?Coupon
    {
        if (! $this->promotionsEnabled()) {
            if ($throwOnInvalid) {
                throw new InvalidCouponException('Los cupones promocionales están deshabilitados por cumplimiento normativo.');
            }

            return null;
        }

        $code = strtoupper(trim($rawCode));
        if ($code === '') {
            return null;
        }

        $coupon = Coupon::query()->where('code', $code)->first();

        if (! $coupon || ! $coupon->is_active) {
            if ($throwOnInvalid) {
                throw new InvalidCouponException("El cupón '{$code}' no existe o está inactivo.");
            }

            return null;
        }

        $now = now();
        if (($coupon->starts_at && $coupon->starts_at->gt($now)) || ($coupon->expires_at && $coupon->expires_at->lt($now))) {
            if ($throwOnInvalid) {
                throw new InvalidCouponException("El cupón '{$code}' ya venció o aún no inicia.");
            }

            return null;
        }

        if ($coupon->max_uses !== null && $coupon->uses_count >= $coupon->max_uses) {
            if ($throwOnInvalid) {
                throw new InvalidCouponException("El cupón '{$code}' alcanzó el máximo de redenciones.");
            }

            return null;
        }

        if ($coupon->requires_account && $user === null) {
            if ($throwOnInvalid) {
                throw new InvalidCouponException("Inicia sesión o crea tu cuenta para aplicar el cupón '{$code}'.");
            }

            return null;
        }

        if ($user !== null && $coupon->max_uses_per_user !== null) {
            $userRedemptions = CouponRedemption::query()
                ->where('coupon_id', $coupon->id)
                ->where('user_id', $user->id)
                ->count();

            if ($userRedemptions >= $coupon->max_uses_per_user) {
                if ($throwOnInvalid) {
                    throw new InvalidCouponException("Ya alcanzaste el límite de uso para el cupón '{$code}'.");
                }

                return null;
            }
        }

        if ($subtotalCop < $coupon->min_order_cop) {
            if ($throwOnInvalid) {
                $minFormatted = MoneyCop::format($coupon->min_order_cop);
                throw new InvalidCouponException("Este cupón requiere una compra mínima de {$minFormatted}.");
            }

            return null;
        }

        return $coupon;
    }

    public function evaluateCoupon(Coupon $coupon, int $subtotalCop): CouponEvaluationData
    {
        $discountCop = 0;
        $freeShipping = false;

        match ($coupon->discount_type) {
            DiscountType::Percentage => $discountCop = $this->calculatePercentageDiscount(
                $subtotalCop,
                $coupon->discount_value,
                $coupon->max_discount_cop
            ),
            DiscountType::FixedCop => $discountCop = min($subtotalCop, $coupon->discount_value),
            DiscountType::FreeShipping => $freeShipping = true,
        };

        return new CouponEvaluationData(
            couponId: $coupon->id,
            code: $coupon->code,
            name: $coupon->name,
            discountCop: $discountCop,
            freeShipping: $freeShipping,
        );
    }

    /**
     * @return array<int, CouponData>
     */
    public function activeHomeCoupons(int $limit = 3): array
    {
        if (! $this->promotionsEnabled()) {
            return [];
        }

        $now = now();

        $entries = StorefrontCache::remember('coupons:active_meta', 1800, static function (): array {
            return Coupon::query()
                ->where('is_active', true)
                ->orderByDesc('id')
                ->get()
                ->map(fn (Coupon $coupon): array => [
                    'startsAt' => $coupon->starts_at?->toIso8601String(),
                    'expiresAt' => $coupon->expires_at?->toIso8601String(),
                    'dto' => CouponData::fromModel($coupon),
                ])
                ->values()
                ->all();
        });

        return collect($entries)
            ->filter(function (array $entry) use ($now): bool {
                $startsOk = $entry['startsAt'] === null || $now->greaterThanOrEqualTo($entry['startsAt']);
                $expiresOk = $entry['expiresAt'] === null || $now->lessThanOrEqualTo($entry['expiresAt']);

                return $startsOk && $expiresOk;
            })
            ->map(fn (array $entry): CouponData => $entry['dto'])
            ->take($limit)
            ->values()
            ->all();
    }

    /**
     * @return array<int, CouponData>
     */
    public function listAvailableCoupons(): array
    {
        if (! $this->promotionsEnabled()) {
            return [];
        }

        return StorefrontCache::remember('coupons:all_active', 1800, static function (): array {
            return Coupon::query()
                ->where('is_active', true)
                ->orderBy('min_order_cop')
                ->get()
                ->map(fn (Coupon $coupon): CouponData => CouponData::fromModel($coupon))
                ->values()
                ->all();
        });
    }

    /**
     * @return array<int, GiftRuleData>
     */
    public function listAllActiveGiftRules(): array
    {
        if (! $this->promotionsEnabled()) {
            return [];
        }

        return StorefrontCache::remember('gifts:all_active', 1800, static function (): array {
            return GiftRule::query()
                ->with('giftVariant.product')
                ->where('is_active', true)
                ->orderBy('min_order_cop')
                ->get()
                ->map(fn (GiftRule $rule): GiftRuleData => GiftRuleData::fromModel($rule))
                ->values()
                ->all();
        });
    }

    /**
     * @return array<int, LoyaltyTransactionData>
     */
    public function listLoyaltyTransactionsForUser(User $user, int $limit = 20): array
    {
        return $user->loyaltyTransactions()
            ->orderByDesc('created_at')
            ->limit($limit)
            ->get()
            ->map(fn (LoyaltyTransaction $tx): LoyaltyTransactionData => LoyaltyTransactionData::fromModel($tx))
            ->values()
            ->all();
    }

    /**
     * @return Collection<int, GiftRuleData>
     */
    public function activeGiftRules(): Collection
    {
        if (! $this->promotionsEnabled()) {
            return collect();
        }

        $now = now();

        $rawRules = StorefrontCache::remember('gifts:active_rules_meta', 1800, static function (): array {
            return GiftRule::query()
                ->with(['giftVariant.product'])
                ->where('is_active', true)
                ->orderBy('min_order_cop')
                ->get()
                ->filter(fn (GiftRule $rule) => $rule->giftVariant
                    && $rule->giftVariant->is_active
                    && $rule->giftVariant->availableStock() > 0
                )
                ->map(fn (GiftRule $rule) => [
                    'startsAt' => $rule->starts_at?->toIso8601String(),
                    'expiresAt' => $rule->expires_at?->toIso8601String(),
                    'dto' => GiftRuleData::fromModel($rule),
                ])
                ->values()
                ->all();
        });

        return collect($rawRules)
            ->filter(function (array $entry) use ($now): bool {
                $startsOk = $entry['startsAt'] === null || $now->greaterThanOrEqualTo($entry['startsAt']);
                $expiresOk = $entry['expiresAt'] === null || $now->lessThanOrEqualTo($entry['expiresAt']);

                return $startsOk && $expiresOk;
            })
            ->map(fn (array $entry): GiftRuleData => $entry['dto'])
            ->values();
    }

    public function evaluateGifts(int $subtotalCop, ?User $user): PromotionProgressData
    {
        $rules = $this->activeGiftRules();

        $unlocked = [];
        $nextGift = null;
        $missingCop = 0;
        $requiresAccountForNext = false;

        foreach ($rules as $dto) {
            $meetsAmount = $subtotalCop >= $dto->minOrderCop;
            $meetsAccount = ! $dto->requiresAccount || $user !== null;

            if ($meetsAmount && $meetsAccount) {
                $unlocked[] = $dto;

                continue;
            }

            if ($nextGift === null) {
                $nextGift = $dto;
                $missingCop = max(0, $dto->minOrderCop - $subtotalCop);
                $requiresAccountForNext = $meetsAmount && ! $meetsAccount;
            }
        }

        return new PromotionProgressData(
            unlockedGifts: $unlocked,
            nextGift: $nextGift,
            missingForNextGiftCop: $missingCop,
            requiresAccountForNextGift: $requiresAccountForNext,
        );
    }

    public function calculateEarnablePoints(int $paidTotalCop): int
    {
        if (! $this->promotionsEnabled()) {
            return 0;
        }

        $copPerPoint = max(1, (int) config('store.loyalty.cop_per_point', 1000));

        return intdiv(max(0, $paidTotalCop), $copPerPoint);
    }

    public function calculateMaxRedeemablePoints(User $user, int $orderRemainingCop): int
    {
        if (! $this->promotionsEnabled()) {
            return 0;
        }

        $pointValueCop = max(1, (int) config('store.loyalty.point_value_cop', 50));
        $maxDiscountByCap = intdiv(max(0, $orderRemainingCop) * 30, 100);
        $maxPointsByCap = intdiv($maxDiscountByCap, $pointValueCop);

        return min($user->loyalty_points, $maxPointsByCap);
    }

    private function calculatePercentageDiscount(int $subtotalCop, int $percentage, ?int $maxDiscountCop): int
    {
        $raw = intdiv($subtotalCop * $percentage, 100);

        if ($maxDiscountCop !== null) {
            $raw = min($raw, $maxDiscountCop);
        }

        return min($subtotalCop, max(0, $raw));
    }
}
