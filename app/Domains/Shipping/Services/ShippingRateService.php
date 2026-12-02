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
        $rates = StorefrontCache::remember('shipping:active_rates', 300, static function (): Collection {
            return ShippingRate::query()
                ->where('is_active', true)
                ->orderBy('base_rate_cop')
                ->get();
        });

        $matching = $rates->filter(function (ShippingRate $rate) use ($department, $city): bool {
            $deptOk = ! $rate->department || ! $department || strcasecmp($rate->department, trim($department)) === 0;
            $cityOk = ! $rate->city || ! $city || strcasecmp($rate->city, trim($city)) === 0;

            return $deptOk && $cityOk;
        });

        $effectiveSet = $matching->isNotEmpty() ? $matching : $rates;

        return $effectiveSet->values()->map(fn (ShippingRate $rate) => $this->toQuote(
            $rate,
            $subtotalAfterDiscountCop,
            $hasFreeShippingCoupon
        ));
    }

    public function resolveSelectedQuote(
        int $shippingRateId,
        int $subtotalAfterDiscountCop,
        bool $hasFreeShippingCoupon = false,
    ): ShippingQuoteData {
        $rate = ShippingRate::query()
            ->where('id', $shippingRateId)
            ->where('is_active', true)
            ->first();

        if (! $rate) {
            throw new DomainException('La tarifa de envío seleccionada no está disponible.', 'shipping_rate_id', 422);
        }

        return $this->toQuote($rate, $subtotalAfterDiscountCop, $hasFreeShippingCoupon);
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

        StorefrontCache::invalidate();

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

        StorefrontCache::invalidate();

        return ShippingRateData::fromModel($rate->refresh());
    }

    private function toQuote(ShippingRate $rate, int $subtotalAfterDiscountCop, bool $hasFreeShippingCoupon): ShippingQuoteData
    {
        $meetsThreshold = $rate->free_shipping_threshold_cop !== null
            && $subtotalAfterDiscountCop >= $rate->free_shipping_threshold_cop;

        $isFree = $hasFreeShippingCoupon || $meetsThreshold;

        return new ShippingQuoteData(
            rateId: $rate->id,
            carrierName: $rate->carrier_name,
            zoneName: $rate->zone_name,
            department: $rate->department,
            city: $rate->city,
            baseRateCop: $rate->base_rate_cop,
            effectiveCostCop: $isFree ? 0 : $rate->base_rate_cop,
            isFree: $isFree,
            freeShippingThresholdCop: $rate->free_shipping_threshold_cop,
            estimatedDaysMin: $rate->estimated_days_min,
            estimatedDaysMax: $rate->estimated_days_max,
            notes: $rate->notes,
        );
    }
}
