import { AdminVariantRow } from '@/components/admin/types';
import { BrushButton } from '@/components/urban/UrbanPrimitives';
import { formatCop } from '@/lib/money';
import { router, useForm } from '@inertiajs/react';
import { Gift, Tag } from 'lucide-react';
import { FormEvent } from 'react';

interface AdminPromotionsTabProps {
    coupons: App.Domains.Promotions.DTOs.CouponData[];
    giftRules: App.Domains.Promotions.DTOs.GiftRuleData[];
    allVariants: AdminVariantRow[];
}

export function AdminPromotionsTab({ coupons, giftRules, allVariants }: AdminPromotionsTabProps) {
    const couponForm = useForm({
        code: '',
        name: '',
        description: '',
        discount_type: 'percentage',
        discount_value: 10,
        min_order_cop: 80000,
        max_discount_cop: '30000',
        max_uses: '',
        requires_account: true,
        expires_at: '',
    });

    const giftForm = useForm({
        name: '',
        description: '',
        min_order_cop: 150000,
        gift_product_variant_id: allVariants[0]?.id ?? 0,
        gift_label: '',
        requires_account: true,
    });

    const handleCreateCoupon = (e: FormEvent) => {
        e.preventDefault();
        couponForm.post(route('admin.coupons.store'), {
            preserveScroll: true,
            onSuccess: () => couponForm.reset('code', 'name', 'description'),
        });
    };

    const handleCreateGift = (e: FormEvent) => {
        e.preventDefault();
        giftForm.post(route('admin.gifts.store'), {
            preserveScroll: true,
            onSuccess: () => giftForm.reset('name', 'description', 'gift_label'),
        });
    };

    return (
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <div className="space-y-4 border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5">
                <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                    <Tag className="h-5 w-5" /> Cupones de Descuento
                </h2>
                <div className="space-y-2 text-xs">
                    {coupons.map((c) => (
                        <div key={c.id} className="flex items-center justify-between border border-[#0D0D0C]/25 bg-[#EAE8E0] p-3">
                            <div>
                                <span className="bg-[#0D0D0C] px-2 py-0.5 font-bold text-[#C8DF2D]">{c.code}</span>
                                <span className="ml-2 font-bold">{c.name}</span>
                                <p className="mt-1 text-[#57564F]">
                                    Usos: {c.usesCount} · Mín: {formatCop(c.minOrderCop, false)}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => router.patch(route('admin.coupons.toggle', c.id))}
                                className={`cursor-pointer border border-[#0D0D0C] px-2.5 py-1 font-bold uppercase ${
                                    c.isActive ? 'bg-[#C8DF2D]' : 'bg-[#DFDDD3]'
                                }`}
                            >
                                {c.isActive ? 'ACTIVO' : 'PAUSADO'}
                            </button>
                        </div>
                    ))}
                </div>

                <form onSubmit={handleCreateCoupon} className="space-y-2.5 border-t border-[#0D0D0C]/20 pt-4 text-xs">
                    <p className="font-bold uppercase">Crear Cupón</p>
                    <div className="grid grid-cols-2 gap-2">
                        <input
                            type="text"
                            placeholder="CÓDIGO (EJ: PARCE10)"
                            value={couponForm.data.code}
                            onChange={(e) => couponForm.setData('code', e.target.value.toUpperCase())}
                            className="border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-1.5 uppercase"
                            required
                        />
                        <input
                            type="text"
                            placeholder="Nombre corto"
                            value={couponForm.data.name}
                            onChange={(e) => couponForm.setData('name', e.target.value)}
                            className="border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-1.5"
                            required
                        />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                        <select
                            value={couponForm.data.discount_type}
                            onChange={(e) => couponForm.setData('discount_type', e.target.value)}
                            className="border border-[#0D0D0C] bg-[#EAE8E0] px-2 py-1.5"
                        >
                            <option value="percentage">% Porcentaje</option>
                            <option value="fixed_cop">Fijo COP</option>
                            <option value="free_shipping">Envío gratis</option>
                        </select>
                        <input
                            type="number"
                            placeholder="Valor"
                            value={couponForm.data.discount_value}
                            onChange={(e) => couponForm.setData('discount_value', Number(e.target.value))}
                            className="border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-1.5"
                            required
                        />
                        <input
                            type="number"
                            placeholder="Mínimo COP"
                            value={couponForm.data.min_order_cop}
                            onChange={(e) => couponForm.setData('min_order_cop', Number(e.target.value))}
                            className="border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-1.5"
                            required
                        />
                    </div>
                    <BrushButton type="submit" disabled={couponForm.processing} className="w-full py-2">
                        CREAR CUPÓN
                    </BrushButton>
                </form>
            </div>

            <div className="space-y-4 border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5">
                <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                    <Gift className="h-5 w-5" /> Regalos por Compra
                </h2>
                <div className="space-y-2 text-xs">
                    {giftRules.map((g) => (
                        <div key={g.id} className="flex items-center justify-between border border-[#0D0D0C]/25 bg-[#EAE8E0] p-3">
                            <div>
                                <p className="font-bold">{g.giftLabel}</p>
                                <p className="text-[#57564F]">
                                    Desde {formatCop(g.minOrderCop)} · {g.variantName}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => router.patch(route('admin.gifts.toggle', g.id))}
                                className={`cursor-pointer border border-[#0D0D0C] px-2.5 py-1 font-bold uppercase ${
                                    g.isActive ? 'bg-[#C8DF2D]' : 'bg-[#DFDDD3]'
                                }`}
                            >
                                {g.isActive ? 'ACTIVO' : 'PAUSADO'}
                            </button>
                        </div>
                    ))}
                </div>

                <form onSubmit={handleCreateGift} className="space-y-2.5 border-t border-[#0D0D0C]/20 pt-4 text-xs">
                    <p className="font-bold uppercase">Crear Regla de Regalo</p>
                    <input
                        type="text"
                        placeholder="Nombre campaña"
                        value={giftForm.data.name}
                        onChange={(e) => giftForm.setData('name', e.target.value)}
                        className="w-full border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-1.5"
                        required
                    />
                    <input
                        type="text"
                        placeholder="Etiqueta visible (ej: Pod Gratis)"
                        value={giftForm.data.gift_label}
                        onChange={(e) => giftForm.setData('gift_label', e.target.value)}
                        className="w-full border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-1.5"
                        required
                    />
                    <div className="grid grid-cols-2 gap-2">
                        <input
                            type="number"
                            placeholder="Compra mínima COP"
                            value={giftForm.data.min_order_cop}
                            onChange={(e) => giftForm.setData('min_order_cop', Number(e.target.value))}
                            className="border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-1.5"
                            required
                        />
                        <select
                            value={giftForm.data.gift_product_variant_id}
                            onChange={(e) => giftForm.setData('gift_product_variant_id', Number(e.target.value))}
                            className="border border-[#0D0D0C] bg-[#EAE8E0] px-2 py-1.5"
                        >
                            {allVariants.map((v) => (
                                <option key={v.id} value={v.id}>
                                    {v.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <BrushButton type="submit" disabled={giftForm.processing} className="w-full py-2">
                        ACTIVAR REGALO
                    </BrushButton>
                </form>
            </div>
        </div>
    );
}
