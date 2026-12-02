import { BrushButton } from '@/components/urban/UrbanPrimitives';
import { formatCop } from '@/lib/money';
import { router, useForm } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { FormEvent } from 'react';

interface AdminShippingTabProps {
    shippingRates: App.Domains.Shipping.DTOs.ShippingRateData[];
}

export function AdminShippingTab({ shippingRates }: AdminShippingTabProps) {
    const shippingForm = useForm({
        carrier_name: '',
        zone_name: '',
        department: '',
        city: '',
        base_rate_cop: 12000,
        free_shipping_threshold_cop: '200000',
        estimated_days_min: 1,
        estimated_days_max: 3,
        is_active: true,
        notes: '',
    });

    const handleCreateShipping = (e: FormEvent) => {
        e.preventDefault();
        shippingForm.post(route('admin.shipping.store'), {
            preserveScroll: true,
            onSuccess: () => shippingForm.reset('carrier_name', 'zone_name', 'department', 'city', 'notes'),
        });
    };

    const handleToggleShippingRate = (rate: App.Domains.Shipping.DTOs.ShippingRateData) => {
        router.patch(
            route('admin.shipping.update', rate.id),
            {
                carrier_name: rate.carrierName,
                zone_name: rate.zoneName,
                department: rate.department ?? '',
                city: rate.city ?? '',
                base_rate_cop: rate.baseRateCop,
                free_shipping_threshold_cop: rate.freeShippingThresholdCop ?? '',
                estimated_days_min: rate.estimatedDaysMin,
                estimated_days_max: rate.estimatedDaysMax,
                is_active: !rate.isActive,
                notes: rate.notes ?? '',
            },
            { preserveScroll: true },
        );
    };

    return (
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
                <h2 className="font-display text-2xl uppercase">Tarifas Definidas por la Empresa</h2>
                {shippingRates.map((rate) => (
                    <div
                        key={rate.id}
                        className="flex flex-wrap items-center justify-between gap-4 border-2 border-[#0D0D0C] bg-[#F4F2EA] p-4 text-xs"
                    >
                        <div>
                            <p className="font-bold uppercase">
                                {rate.carrierName} — {rate.zoneName}
                            </p>
                            <p className="text-[#57564F]">
                                Tarifa: <strong>{formatCop(rate.baseRateCop)}</strong> · Gratis desde:{' '}
                                {rate.freeShippingThresholdCop ? formatCop(rate.freeShippingThresholdCop) : 'No aplica'} · {rate.estimatedDaysMin}–
                                {rate.estimatedDaysMax} días
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => handleToggleShippingRate(rate)}
                            className={`cursor-pointer border border-[#0D0D0C] px-3 py-1.5 font-bold uppercase ${
                                rate.isActive ? 'bg-[#C8DF2D]' : 'bg-[#DFDDD3]'
                            }`}
                        >
                            {rate.isActive ? 'ACTIVA' : 'INACTIVA'}
                        </button>
                    </div>
                ))}
            </div>

            <form onSubmit={handleCreateShipping} className="space-y-3 border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5 text-xs lg:col-span-5">
                <h3 className="font-display flex items-center gap-1.5 text-2xl uppercase">
                    <Plus className="h-5 w-5" /> Nueva Tarifa Transportadora
                </h3>
                <input
                    type="text"
                    placeholder="Transportadora (ej: Envía, Coordinadora)"
                    value={shippingForm.data.carrier_name}
                    onChange={(e) => shippingForm.setData('carrier_name', e.target.value)}
                    className="w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                    required
                />
                <input
                    type="text"
                    placeholder="Zona (ej: Medellín y Área Metropolitana)"
                    value={shippingForm.data.zone_name}
                    onChange={(e) => shippingForm.setData('zone_name', e.target.value)}
                    className="w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                    required
                />
                <div className="grid grid-cols-2 gap-2">
                    <input
                        type="number"
                        placeholder="Tarifa COP"
                        value={shippingForm.data.base_rate_cop}
                        onChange={(e) => shippingForm.setData('base_rate_cop', Number(e.target.value))}
                        className="border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                        required
                    />
                    <input
                        type="number"
                        placeholder="Gratis desde COP (opc)"
                        value={shippingForm.data.free_shipping_threshold_cop}
                        onChange={(e) => shippingForm.setData('free_shipping_threshold_cop', e.target.value)}
                        className="border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                    />
                </div>
                <input
                    type="text"
                    placeholder="Notas cobertura"
                    value={shippingForm.data.notes}
                    onChange={(e) => shippingForm.setData('notes', e.target.value)}
                    className="w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                />
                <BrushButton type="submit" disabled={shippingForm.processing} className="w-full">
                    GUARDAR TARIFA
                </BrushButton>
            </form>
        </div>
    );
}
