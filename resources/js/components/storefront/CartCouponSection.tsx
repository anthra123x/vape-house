import { formatCop } from '@/lib/money';
import { ensureCsrfCookie } from '@/lib/storefrontContext';
import { router } from '@inertiajs/react';
import { Tag, X } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface CartCouponSectionProps {
    appliedCoupon: App.Domains.Promotions.DTOs.CouponEvaluationData | null;
    couponError?: string;
}

export function CartCouponSection({ appliedCoupon, couponError }: CartCouponSectionProps) {
    const [couponCode, setCouponCode] = useState('');
    const [applyingCoupon, setApplyingCoupon] = useState(false);

    const handleApplyCoupon = async (e: FormEvent) => {
        e.preventDefault();
        if (!couponCode.trim()) return;
        setApplyingCoupon(true);
        await ensureCsrfCookie();
        router.post(
            route('cart.coupon.apply'),
            { code: couponCode.trim() },
            {
                preserveScroll: true,
                onSuccess: () => setCouponCode(''),
                onFinish: () => setApplyingCoupon(false),
            },
        );
    };

    const handleRemoveCoupon = async () => {
        await ensureCsrfCookie();
        router.delete(route('cart.coupon.remove'), { preserveScroll: true });
    };

    if (appliedCoupon) {
        return (
            <div className="mb-3 flex items-center justify-between border border-[#0D0D0C] bg-[#0D0D0C] px-3 py-2 text-xs text-[#EAE8E0]">
                <span className="flex items-center gap-1.5 font-semibold">
                    <Tag className="h-3.5 w-3.5 text-[#C8DF2D]" />
                    Cupón <strong>{appliedCoupon.code}</strong>
                    {appliedCoupon.freeShipping ? ' (Envío gratis)' : ` (-${formatCop(appliedCoupon.discountCop, false)})`}
                </span>
                <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="cursor-pointer text-[#C8DF2D] hover:text-white"
                    aria-label="Quitar cupón"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>
        );
    }

    return (
        <form onSubmit={handleApplyCoupon} className="mb-3">
            <div className="flex gap-2">
                <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="CUPÓN (EJ: BOGOTA15)"
                    className="flex-1 border border-[#0D0D0C] bg-[#F4F2EA] px-3 py-1.5 text-xs font-semibold uppercase placeholder:text-[#78756C] focus:outline-hidden"
                />
                <button
                    type="submit"
                    disabled={applyingCoupon}
                    className="cursor-pointer border border-[#0D0D0C] bg-[#0D0D0C] px-3 py-1.5 text-xs font-bold tracking-wider text-[#C8DF2D] uppercase hover:bg-[#1E1E1B]"
                >
                    APLICAR
                </button>
            </div>
            {couponError && <p className="mt-1 text-[11px] font-medium text-[#B91C1C]">{couponError}</p>}
        </form>
    );
}
