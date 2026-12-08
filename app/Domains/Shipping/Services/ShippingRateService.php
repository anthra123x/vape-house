<?php

namespace App\Domains\Shipping\Services;

use App\Domains\Shared\Exceptions\DomainException;
use App\Domains\Shared\Support\StorefrontCache;
use App\Domains\Shipping\DTOs\ShippingQuoteData;
use App\Domains\Shipping\DTOs\ShippingRateData;
use App\Domains\Shipping\DTOs\UpsertShippingRateData;
use App\Domains\Shipping\Models\ShippingRate;
use Illuminate\Support\Collection;

class ShippingRateService
{
    /**
     * @return Collection<int, ShippingQuoteData>
     */
    public function quoteAvailableRates(
        int $subtotalAfterDiscountCop,
        bool $hasFreeShippingCoupon = false,
        ?string $department = null,
        ?string $city = null,
    ): Collection {
        $rates = StorefrontCache::remember('shipping:active_rates', 1800, static function (): array {
            return ShippingRate::query()
                ->where('is_active', true)
                ->orderBy('base_rate_cop')
                ->get()
                ->map(fn (ShippingRate $rate): ShippingRateData => ShippingRateData::fromModel($rate))
                ->values()
                ->all();
        }, withLock: false);

        $ratesCollection = collect($rates);

        $matching = $ratesCollection->filter(
            static fn (ShippingRateData $rate): bool => self::matchesRateZone(
                $rate->department,
                $rate->city,
                $department,
                $city,
            )
        );

        return $matching->values()->map(fn (ShippingRateData $rate) => $this->toQuote(
            $rate,
            $subtotalAfterDiscountCop,
            $hasFreeShippingCoupon
        ));
    }

    public function resolveSelectedQuote(
        int $shippingRateId,
        int $subtotalAfterDiscountCop,
        bool $hasFreeShippingCoupon = false,
        ?string $department = null,
        ?string $city = null,
    ): ShippingQuoteData {
        $rate = ShippingRate::query()
            ->where('id', $shippingRateId)
            ->where('is_active', true)
            ->first();

        if (! $rate) {
            throw new DomainException('La tarifa de envío seleccionada no está disponible.', 'shipping_rate_id', 422);
        }

        if (! self::matchesRateZone($rate->department, $rate->city, $department, $city)) {
            throw new DomainException(
                'La tarifa de envío seleccionada no corresponde al departamento o ciudad de entrega.',
                'shipping_rate_id',
                422
            );
        }

        return $this->toQuote(ShippingRateData::fromModel($rate), $subtotalAfterDiscountCop, $hasFreeShippingCoupon);
    }

    private static function matchesRateZone(
        ?string $rateDepartment,
        ?string $rateCity,
        ?string $targetDepartment,
        ?string $targetCity,
    ): bool {
        $expectedDept = self::normalizeZoneValue($rateDepartment);
        $actualDept = self::normalizeZoneValue($targetDepartment);
        if ($expectedDept !== null && ($actualDept === null || $expectedDept !== $actualDept)) {
            return false;
        }

        $expectedCity = self::normalizeZoneValue($rateCity);
        $actualCity = self::normalizeZoneValue($targetCity);
        if ($expectedCity !== null && ($actualCity === null || $expectedCity !== $actualCity)) {
            return false;
        }

        return true;
    }

    private static function normalizeZoneValue(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $trimmed = trim((string) preg_replace('/\s+/', ' ', $value));
        if ($trimmed === '') {
            return null;
        }

        $lower = mb_strtolower($trimmed, 'UTF-8');

        return strtr($lower, [
            'á' => 'a',
            'à' => 'a',
            'ä' => 'a',
            'â' => 'a',
            'é' => 'e',
            'è' => 'e',
            'ë' => 'e',
            'ê' => 'e',
            'í' => 'i',
            'ì' => 'i',
            'ï' => 'i',
            'î' => 'i',
            'ó' => 'o',
            'ò' => 'o',
            'ö' => 'o',
            'ô' => 'o',
            'ú' => 'u',
            'ù' => 'u',
            'ü' => 'u',
            'û' => 'u',
            'ñ' => 'n',
        ]);
    }

    /**
     * @return Collection<int, ShippingRateData>
     */
    public function listAllForAdmin(): Collection
    {
        return ShippingRate::query()
            ->orderByDesc('is_active')
            ->orderBy('carrier_name')
            ->get()
            ->map(fn (ShippingRate $rate) => ShippingRateData::fromModel($rate));
    }

    public function create(UpsertShippingRateData $input): ShippingRateData
    {
        $rate = ShippingRate::create([
            'carrier_name' => $input->carrierName,
            'zone_name' => $input->zoneName,
            'department' => $input->department,
            'city' => $input->city,
            'base_rate_cop' => $input->baseRateCop,
            'free_shipping_threshold_cop' => $input->freeShippingThresholdCop,
            'estimated_days_min' => $input->estimatedDaysMin,
            'estimated_days_max' => $input->estimatedDaysMax,
            'is_active' => $input->isActive,
            'notes' => $input->notes,
        ]);

        StorefrontCache::invalidate('shipping');

        return ShippingRateData::fromModel($rate);
    }

    public function update(ShippingRate $rate, UpsertShippingRateData $input): ShippingRateData
    {
        $rate->update([
            'carrier_name' => $input->carrierName,
            'zone_name' => $input->zoneName,
            'department' => $input->department,
            'city' => $input->city,
            'base_rate_cop' => $input->baseRateCop,
            'free_shipping_threshold_cop' => $input->freeShippingThresholdCop,
            'estimated_days_min' => $input->estimatedDaysMin,
            'estimated_days_max' => $input->estimatedDaysMax,
            'is_active' => $input->isActive,
            'notes' => $input->notes,
        ]);

        StorefrontCache::invalidate('shipping');

        return ShippingRateData::fromModel($rate->refresh());
    }

    public function toQuote(ShippingRateData $rate, int $subtotalAfterDiscountCop, bool $hasFreeShippingCoupon): ShippingQuoteData
    {
        $meetsThreshold = $rate->freeShippingThresholdCop !== null
            && $subtotalAfterDiscountCop >= $rate->freeShippingThresholdCop;

        $isFree = $hasFreeShippingCoupon || $meetsThreshold;

        return new ShippingQuoteData(
            rateId: $rate->id,
            carrierName: $rate->carrierName,
            zoneName: $rate->zoneName,
            department: $rate->department,
            city: $rate->city,
            baseRateCop: $rate->baseRateCop,
            effectiveCostCop: $isFree ? 0 : $rate->baseRateCop,
            isFree: $isFree,
            freeShippingThresholdCop: $rate->freeShippingThresholdCop,
            estimatedDaysMin: $rate->estimatedDaysMin,
            estimatedDaysMax: $rate->estimatedDaysMax,
            notes: $rate->notes,
        );
    }
}
