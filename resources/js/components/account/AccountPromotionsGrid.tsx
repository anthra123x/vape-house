import { formatCop } from '@/lib/money';
import { router } from '@inertiajs/react';
import { Gift, Tag } from 'lucide-react';

interface AccountPromotionsGridProps {
    availableCoupons: App.Domains.Promotions.DTOs.CouponData[];
    giftRules: App.Domains.Promotions.DTOs.GiftRuleData[];
}

export function AccountPromotionsGrid({ availableCoupons, giftRules }: AccountPromotionsGridProps) {
    const handleApplyCoupon = (code: string) => {
        router.post(route('cart.coupon.apply'), { code }, { preserveScroll: true });
    };

    return (
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
                <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                    <Tag className="h-5 w-5" /> Cupones para tu Cuenta
                </h2>
                <div className="mt-4 space-y-3">
                    {availableCoupons.map((coupon) => (
                        <div key={coupon.id} className="flex items-center justify-between gap-3 border border-[#0D0D0C]/30 bg-[#EAE8E0] p-3.5">
                            <div>
                                <span className="bg-[#0D0D0C] px-2 py-0.5 text-xs font-bold text-[#C8DF2D]">{coupon.code}</span>
                                <p className="mt-1 text-xs font-bold">{coupon.name}</p>
                                <p className="text-[11px] text-[#57564F]">{coupon.description || `Mínimo ${formatCop(coupon.minOrderCop)}`}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleApplyCoupon(coupon.code)}
                                className="shrink-0 cursor-pointer border border-[#0D0D0C] bg-[#C8DF2D] px-3 py-1.5 text-[11px] font-bold uppercase hover:bg-[#D6EE36]"
                            >
                                USAR EN BOLSA
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
                <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                    <Gift className="h-5 w-5" /> Regalos Automáticos por Compra
                </h2>
                <div className="mt-4 space-y-3">
                    {giftRules.map((rule) => (
                        <div key={rule.id} className="flex items-center justify-between gap-3 border border-[#0D0D0C]/30 bg-[#EAE8E0] p-3.5">
                            <div>
                                <p className="text-xs font-bold uppercase">{rule.giftLabel}</p>
                                <p className="mt-0.5 text-[11px] text-[#57564F]">{rule.description}</p>
                            </div>
                            <span className="shrink-0 bg-[#0D0D0C] px-2.5 py-1 text-[11px] font-bold text-[#C8DF2D]">
                                Desde {formatCop(rule.minOrderCop, false)}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
