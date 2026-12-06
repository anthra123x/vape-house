import { BrushButton } from '@/components/urban/UrbanPrimitives';
import { formatCop, splitIncludedIva } from '@/lib/money';
import { Gift } from 'lucide-react';

interface CheckoutSummaryCardProps {
    cart: App.Domains.Cart.DTOs.CartData;
    selectedQuote?: App.Domains.Shipping.DTOs.ShippingQuoteData;
    shippingCost: number;
    pointsDiscountCop: number;
    finalTotalCop: number;
    ivaRate: number;
    promotionsEnabled: boolean;
    processing: boolean;
    errorMessage?: string;
}

export function CheckoutSummaryCard({
    cart,
    selectedQuote,
    shippingCost,
    pointsDiscountCop,
    finalTotalCop,
    ivaRate,
    promotionsEnabled,
    processing,
    errorMessage,
}: CheckoutSummaryCardProps) {
    const afterDiscount = Math.max(0, cart.subtotalCop - cart.discountCop);
    const taxableGoodsCop = Math.max(0, afterDiscount - pointsDiscountCop);
    const ivaSplit = splitIncludedIva(taxableGoodsCop, ivaRate);

    return (
        <div className="sticky top-24 border-2 border-[#0D0D0C] bg-[#0D0D0C] p-6 text-[#EAE8E0] shadow-[10px_10px_0px_0px_#C8DF2D]">
            <h2 className="font-display text-2xl text-[#C8DF2D] uppercase">RESUMEN DEL PEDIDO</h2>

            <div className="mt-4 space-y-3 border-b border-white/15 pb-4">
                {cart.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                            <p className="truncate font-bold text-[#F4F2EA]">
                                {item.quantity}x {item.productName}
                            </p>
                            <p className="text-[#A6A49B]">
                                {item.flavor} · {item.nicotineMg}mg
                            </p>
                        </div>
                        <span className="shrink-0 font-bold">{formatCop(item.lineTotalCop, false)}</span>
                    </div>
                ))}

                {promotionsEnabled &&
                    cart.promotions.unlockedGifts.map((gift) => (
                        <div key={gift.id} className="flex items-center justify-between bg-[#C8DF2D] px-2.5 py-1.5 text-xs font-bold text-[#0D0D0C]">
                            <span className="flex items-center gap-1.5">
                                <Gift className="h-3.5 w-3.5" />
                                {gift.giftLabel}
                            </span>
                            <span>$0</span>
                        </div>
                    ))}
            </div>

            <div className="mt-4 space-y-2 text-xs text-[#A6A49B]">
                <div className="flex justify-between">
                    <span>Subtotal productos (IVA incl.)</span>
                    <span className="font-semibold text-[#EAE8E0]">{formatCop(cart.subtotalCop)}</span>
                </div>
                {cart.discountCop > 0 && (
                    <div className="flex justify-between text-[#C8DF2D]">
                        <span>Cupón ({cart.appliedCoupon?.code})</span>
                        <span>-{formatCop(cart.discountCop)}</span>
                    </div>
                )}
                {pointsDiscountCop > 0 && (
                    <div className="flex justify-between text-[#C8DF2D]">
                        <span>Redención puntos</span>
                        <span>-{formatCop(pointsDiscountCop)}</span>
                    </div>
                )}
                <div className="flex justify-between text-[11px] text-[#8E8C82]">
                    <span>Base gravable productos</span>
                    <span>{formatCop(ivaSplit.baseCop)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-[#8E8C82]">
                    <span>IVA ({ivaSplit.rate}%) incluido</span>
                    <span>{formatCop(ivaSplit.ivaCop)}</span>
                </div>
                <div className="flex justify-between">
                    <span>Envío ({selectedQuote?.carrierName ?? 'Sin cobertura'})</span>
                    <span className="font-semibold text-[#EAE8E0]">
                        {!selectedQuote ? 'NO DISPONIBLE' : shippingCost === 0 ? 'GRATIS' : formatCop(shippingCost)}
                    </span>
                </div>
            </div>

            <div className="mt-5 flex items-baseline justify-between border-t border-white/15 pt-4">
                <span className="text-xs font-bold tracking-widest uppercase">TOTAL A PAGAR</span>
                <span className="font-display text-3xl text-[#C8DF2D]">{formatCop(finalTotalCop)}</span>
            </div>

            {errorMessage && <p className="mt-3 bg-[#B91C1C]/20 p-2.5 text-xs text-[#FCA5A5]">{errorMessage}</p>}

            <div className="mt-6">
                <BrushButton type="submit" variant="lime" disabled={processing || !selectedQuote} className="w-full py-3.5 text-sm">
                    {processing ? 'PROCESANDO ORDEN...' : 'CONFIRMAR PEDIDO'}
                </BrushButton>
            </div>
        </div>
    );
}
