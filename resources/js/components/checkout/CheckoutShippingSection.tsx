import { formatCop } from '@/lib/money';
import { Truck } from 'lucide-react';

interface CheckoutShippingSectionProps {
    shippingQuotes: App.Domains.Shipping.DTOs.ShippingQuoteData[];
    selectedRateId: number;
    error?: string;
    onSelectRate: (rateId: number) => void;
}

export function CheckoutShippingSection({ shippingQuotes, selectedRateId, error, onSelectRate }: CheckoutShippingSectionProps) {
    return (
        <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
            <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                <Truck className="h-5 w-5" /> 2. Tarifa de Envío (Transportadora)
            </h2>
            <p className="mt-1 text-xs text-[#57564F]">
                Entrega personal 18+: el repartidor verificará cédula física original del destinatario al momento de entregar.
            </p>

            <div className="mt-4 space-y-3">
                {shippingQuotes.length === 0 ? (
                    <div className="border-2 border-dashed border-[#B91C1C]/50 bg-[#FEE2E2]/40 p-4 text-xs text-[#7F1D1D]">
                        No encontramos tarifas de envío activas para el departamento o ciudad seleccionados. Verifica tu ubicación o contáctanos.
                    </div>
                ) : (
                    shippingQuotes.map((quote) => {
                        const active = Number(selectedRateId) === quote.rateId;
                        return (
                            <label
                                key={quote.rateId}
                                className={`flex cursor-pointer items-center justify-between border-2 p-4 transition-colors ${
                                    active
                                        ? 'border-[#0D0D0C] bg-[#0D0D0C] text-[#EAE8E0]'
                                        : 'border-[#0D0D0C]/30 bg-[#EAE8E0] hover:border-[#0D0D0C]'
                                }`}
                            >
                                <div className="flex items-start gap-3">
                                    <input
                                        type="radio"
                                        name="shipping_rate_id"
                                        checked={active}
                                        onChange={() => onSelectRate(quote.rateId)}
                                        className="mt-1 accent-[#C8DF2D]"
                                    />
                                    <div>
                                        <p className="text-sm font-bold uppercase">{quote.carrierName}</p>
                                        <p className={`text-xs ${active ? 'text-[#A6A49B]' : 'text-[#57564F]'}`}>
                                            {quote.zoneName} · {quote.estimatedDaysMin}–{quote.estimatedDaysMax} días hábiles
                                        </p>
                                        {quote.notes && (
                                            <p className={`mt-0.5 text-[11px] ${active ? 'text-[#C8DF2D]' : 'text-[#57564F]'}`}>{quote.notes}</p>
                                        )}
                                    </div>
                                </div>
                                <span className={`font-display text-xl ${active ? 'text-[#C8DF2D]' : 'text-[#0D0D0C]'}`}>
                                    {quote.isFree ? 'GRATIS' : formatCop(quote.effectiveCostCop, false)}
                                </span>
                            </label>
                        );
                    })
                )}
            </div>
            {error && <p className="mt-2 text-xs text-[#B91C1C]">{error}</p>}
        </div>
    );
}
