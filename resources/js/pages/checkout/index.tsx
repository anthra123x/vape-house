import { BrushButton, LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { formatCop } from '@/lib/money';
import { SharedData } from '@/types';
import { Head, useForm, usePage } from '@inertiajs/react';
import { Gift, MapPin, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';

interface CheckoutProps {
    addresses: App.Domains.Identity.DTOs.UserAddressData[];
    shippingQuotes: App.Domains.Shipping.DTOs.ShippingQuoteData[];
    maxRedeemablePoints: number;
    idempotencyKey: string;
    paymentMethods: Array<{ value: string; label: string }>;
}

const DEPARTMENTS_CO = [
    'Bogotá D.C.',
    'Antioquia',
    'Valle del Cauca',
    'Atlántico',
    'Santander',
    'Cundinamarca',
    'Risaralda',
    'Bolívar',
    'Otro Departamento',
];

export default function CheckoutIndex({ addresses, shippingQuotes, maxRedeemablePoints, idempotencyKey, paymentMethods }: CheckoutProps) {
    const { auth, cart, store } = usePage<SharedData>().props;
    const user = auth.user!;
    const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;

    const [selectedAddressId, setSelectedAddressId] = useState<number | 'new'>(defaultAddress ? defaultAddress.id : 'new');

    const form = useForm({
        idempotency_key: idempotencyKey,
        shipping_rate_id: shippingQuotes[0]?.rateId ?? 0,
        payment_method: paymentMethods[0]?.value ?? 'wompi_pse',
        recipient_name: defaultAddress?.recipientName ?? user.name,
        phone: defaultAddress?.phone ?? user.phone ?? '',
        department: defaultAddress?.department ?? 'Bogotá D.C.',
        city: defaultAddress?.city ?? 'Bogotá',
        address_line: defaultAddress?.addressLine ?? '',
        neighborhood: defaultAddress?.neighborhood ?? '',
        notes: defaultAddress?.notes ?? '',
        birth_date: '',
        points_to_redeem: 0,
        save_address: true as boolean,
        address_label: 'Principal',
        confirm_age: Boolean(user.age_verified_at),
    });

    const allErrors = form.errors as Record<string, string | undefined>;

    const handleSelectSavedAddress = (addr: App.Domains.Identity.DTOs.UserAddressData) => {
        setSelectedAddressId(addr.id);
        form.setData((prev) => ({
            ...prev,
            recipient_name: addr.recipientName,
            phone: addr.phone,
            department: addr.department,
            city: addr.city,
            address_line: addr.addressLine,
            neighborhood: addr.neighborhood ?? '',
            notes: addr.notes ?? '',
            save_address: false,
        }));
    };

    const selectedQuote = useMemo(
        () => shippingQuotes.find((q) => q.rateId === Number(form.data.shipping_rate_id)) ?? shippingQuotes[0],
        [shippingQuotes, form.data.shipping_rate_id],
    );

    const afterDiscount = Math.max(0, cart.subtotalCop - cart.discountCop);
    const shippingCost = selectedQuote?.effectiveCostCop ?? 0;
    const pointsDiscountCop = Math.min(maxRedeemablePoints, Number(form.data.points_to_redeem || 0)) * store.loyaltyPointValueCop;
    const finalTotalCop = Math.max(0, afterDiscount + shippingCost - pointsDiscountCop);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post(route('checkout.store'));
    };

    return (
        <UrbanStoreLayout>
            <Head title="Checkout" />

            <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                <div className="border-b-2 border-[#0D0D0C] pb-5">
                    <p className="text-[11px] font-bold tracking-[0.18em] text-[#57564F] uppercase">PEDIDO SEGURO · COLOMBIA (COP)</p>
                    <h1 className="font-display mt-1 text-4xl uppercase sm:text-5xl">
                        FINALIZAR <LimeHighlight>COMPRA</LimeHighlight>
                    </h1>
                </div>

                <form onSubmit={handleSubmit} className="mt-8 grid gap-10 lg:grid-cols-12">
                    {/* Left Form Column */}
                    <div className="space-y-8 lg:col-span-7">
                        {/* 1. Saved addresses or new address */}
                        <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
                            <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                                <MapPin className="h-5 w-5" /> 1. Dirección de Envío
                            </h2>

                            {addresses.length > 0 && (
                                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                    {addresses.map((addr) => (
                                        <button
                                            key={addr.id}
                                            type="button"
                                            onClick={() => handleSelectSavedAddress(addr)}
                                            className={`cursor-pointer border-2 p-3 text-left text-xs transition-colors ${
                                                selectedAddressId === addr.id
                                                    ? 'border-[#0D0D0C] bg-[#0D0D0C] text-[#EAE8E0]'
                                                    : 'border-[#0D0D0C]/30 bg-[#EAE8E0] hover:border-[#0D0D0C]'
                                            }`}
                                        >
                                            <p className="font-bold text-[#C8DF2D] uppercase">{addr.label}</p>
                                            <p className="mt-1 font-semibold">{addr.recipientName}</p>
                                            <p className="opacity-80">
                                                {addr.addressLine} · {addr.city}
                                            </p>
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedAddressId('new');
                                            form.setData((prev) => ({
                                                ...prev,
                                                address_line: '',
                                                neighborhood: '',
                                                save_address: true,
                                            }));
                                        }}
                                        className={`cursor-pointer border-2 border-dashed p-3 text-left text-xs font-bold uppercase ${
                                            selectedAddressId === 'new'
                                                ? 'border-[#0D0D0C] bg-[#C8DF2D] text-[#0D0D0C]'
                                                : 'border-[#0D0D0C]/40 hover:border-[#0D0D0C]'
                                        }`}
                                    >
                                        + Usar nueva dirección
                                    </button>
                                </div>
                            )}

                            <div className="mt-5 grid gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="block text-[11px] font-bold uppercase">Nombre quien recibe</label>
                                    <input
                                        type="text"
                                        value={form.data.recipient_name}
                                        onChange={(e) => form.setData('recipient_name', e.target.value)}
                                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                                        required
                                    />
                                    {form.errors.recipient_name && <p className="mt-1 text-xs text-[#B91C1C]">{form.errors.recipient_name}</p>}
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase">Celular / WhatsApp</label>
                                    <input
                                        type="text"
                                        value={form.data.phone}
                                        onChange={(e) => form.setData('phone', e.target.value)}
                                        placeholder="300 123 4567"
                                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                                        required
                                    />
                                    {form.errors.phone && <p className="mt-1 text-xs text-[#B91C1C]">{form.errors.phone}</p>}
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase">Departamento</label>
                                    <select
                                        value={form.data.department}
                                        onChange={(e) => form.setData('department', e.target.value)}
                                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                                    >
                                        {DEPARTMENTS_CO.map((d) => (
                                            <option key={d} value={d}>
                                                {d}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase">Ciudad / Municipio</label>
                                    <input
                                        type="text"
                                        value={form.data.city}
                                        onChange={(e) => form.setData('city', e.target.value)}
                                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                                        required
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-[11px] font-bold uppercase">Dirección exacta</label>
                                    <input
                                        type="text"
                                        value={form.data.address_line}
                                        onChange={(e) => form.setData('address_line', e.target.value)}
                                        placeholder="Calle / Carrera # XX - XX Apto / Casa"
                                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                                        required
                                    />
                                    {form.errors.address_line && <p className="mt-1 text-xs text-[#B91C1C]">{form.errors.address_line}</p>}
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase">Barrio (opcional)</label>
                                    <input
                                        type="text"
                                        value={form.data.neighborhood}
                                        onChange={(e) => form.setData('neighborhood', e.target.value)}
                                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase">Notas de entrega</label>
                                    <input
                                        type="text"
                                        value={form.data.notes}
                                        onChange={(e) => form.setData('notes', e.target.value)}
                                        placeholder="Portería, timbre, horario..."
                                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* 2. Company Shipping Carrier Tariffs */}
                        <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
                            <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                                <Truck className="h-5 w-5" /> 2. Tarifa de Envío (Transportadora)
                            </h2>
                            <p className="mt-1 text-xs text-[#57564F]">
                                Tarifas oficiales configuradas por la tienda según transportadora y cobertura.
                            </p>

                            <div className="mt-4 space-y-3">
                                {shippingQuotes.map((quote) => {
                                    const active = Number(form.data.shipping_rate_id) === quote.rateId;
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
                                                    onChange={() => form.setData('shipping_rate_id', quote.rateId)}
                                                    className="mt-1 accent-[#C8DF2D]"
                                                />
                                                <div>
                                                    <p className="text-sm font-bold uppercase">{quote.carrierName}</p>
                                                    <p className={`text-xs ${active ? 'text-[#A6A49B]' : 'text-[#57564F]'}`}>
                                                        {quote.zoneName} · {quote.estimatedDaysMin}–{quote.estimatedDaysMax} días hábiles
                                                    </p>
                                                    {quote.notes && (
                                                        <p className={`mt-0.5 text-[11px] ${active ? 'text-[#C8DF2D]' : 'text-[#57564F]'}`}>
                                                            {quote.notes}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            <span className={`font-display text-xl ${active ? 'text-[#C8DF2D]' : 'text-[#0D0D0C]'}`}>
                                                {quote.isFree ? 'GRATIS' : formatCop(quote.effectiveCostCop, false)}
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 3. Payment Method + Loyalty + Age Verification */}
                        <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
                            <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                                <ShieldCheck className="h-5 w-5" /> 3. Medio de Pago & Edad 18+
                            </h2>

                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                {paymentMethods.map((pm) => (
                                    <label
                                        key={pm.value}
                                        className={`flex cursor-pointer items-center gap-2.5 border-2 p-3.5 text-xs font-bold uppercase ${
                                            form.data.payment_method === pm.value
                                                ? 'border-[#0D0D0C] bg-[#C8DF2D] text-[#0D0D0C]'
                                                : 'border-[#0D0D0C]/30 bg-[#EAE8E0]'
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name="payment_method"
                                            checked={form.data.payment_method === pm.value}
                                            onChange={() => form.setData('payment_method', pm.value)}
                                        />
                                        <span>{pm.label}</span>
                                    </label>
                                ))}
                            </div>

                            {/* Redeem Loyalty Points */}
                            {user.loyalty_points > 0 && maxRedeemablePoints > 0 && (
                                <div className="mt-5 border border-[#0D0D0C] bg-[#DFDDD3] p-4">
                                    <div className="flex items-center justify-between text-xs font-bold uppercase">
                                        <span className="flex items-center gap-1.5">
                                            <Sparkles className="h-4 w-4" />
                                            Redimir puntos Club VAPRZ ({user.loyalty_points} disp.)
                                        </span>
                                        <span>Máx {maxRedeemablePoints} pts</span>
                                    </div>
                                    <div className="mt-2 flex items-center gap-3">
                                        <input
                                            type="range"
                                            min={0}
                                            max={maxRedeemablePoints}
                                            value={form.data.points_to_redeem}
                                            onChange={(e) => form.setData('points_to_redeem', Number(e.target.value))}
                                            className="flex-1 accent-[#0D0D0C]"
                                        />
                                        <span className="bg-[#0D0D0C] px-2.5 py-1 text-xs font-bold text-[#C8DF2D]">
                                            -{formatCop(pointsDiscountCop, false)}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Age verification */}
                            {!user.age_verified_at && (
                                <div className="mt-5">
                                    <label className="block text-[11px] font-bold uppercase">Fecha de nacimiento (verificación 18+ requerida)</label>
                                    <input
                                        type="date"
                                        value={form.data.birth_date}
                                        onChange={(e) => form.setData('birth_date', e.target.value)}
                                        className="mt-1 border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                                        required
                                    />
                                    {form.errors.birth_date && <p className="mt-1 text-xs text-[#B91C1C]">{form.errors.birth_date}</p>}
                                </div>
                            )}

                            <label className="mt-5 flex items-start gap-2.5 text-xs">
                                <input
                                    type="checkbox"
                                    checked={form.data.confirm_age}
                                    onChange={(e) => form.setData('confirm_age', e.target.checked)}
                                    className="mt-0.5 h-4 w-4 accent-[#0D0D0C]"
                                />
                                <span>
                                    Declaro bajo gravedad de juramento ser mayor de {store.minAge} años en Colombia y acepto recibir productos de
                                    vapeo en la dirección indicada.
                                </span>
                            </label>
                            {form.errors.confirm_age && <p className="mt-1 text-xs text-[#B91C1C]">{form.errors.confirm_age}</p>}
                        </div>
                    </div>

                    {/* Right Order Summary */}
                    <div className="lg:col-span-5">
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

                                {cart.promotions.unlockedGifts.map((gift) => (
                                    <div
                                        key={gift.id}
                                        className="flex items-center justify-between bg-[#C8DF2D] px-2.5 py-1.5 text-xs font-bold text-[#0D0D0C]"
                                    >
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
                                    <span>Subtotal productos</span>
                                    <span className="font-semibold text-[#EAE8E0]">{formatCop(cart.subtotalCop)}</span>
                                </div>
                                {cart.discountCop > 0 && (
                                    <div className="flex justify-between text-[#C8DF2D]">
                                        <span>Cupón ({cart.appliedCoupon?.code})</span>
                                        <span>-{formatCop(cart.discountCop)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between">
                                    <span>Envío ({selectedQuote?.carrierName})</span>
                                    <span className="font-semibold text-[#EAE8E0]">{shippingCost === 0 ? 'GRATIS' : formatCop(shippingCost)}</span>
                                </div>
                                {pointsDiscountCop > 0 && (
                                    <div className="flex justify-between text-[#C8DF2D]">
                                        <span>Redención puntos</span>
                                        <span>-{formatCop(pointsDiscountCop)}</span>
                                    </div>
                                )}
                            </div>

                            <div className="mt-5 flex items-baseline justify-between border-t border-white/15 pt-4">
                                <span className="text-xs font-bold tracking-widest uppercase">TOTAL A PAGAR</span>
                                <span className="font-display text-3xl text-[#C8DF2D]">{formatCop(finalTotalCop)}</span>
                            </div>

                            {(allErrors.stock || allErrors.cart || allErrors.domain) && (
                                <p className="mt-3 bg-[#B91C1C]/20 p-2.5 text-xs text-[#FCA5A5]">
                                    {allErrors.stock || allErrors.cart || allErrors.domain}
                                </p>
                            )}

                            <div className="mt-6">
                                <BrushButton type="submit" variant="lime" disabled={form.processing} className="w-full py-3.5 text-sm">
                                    {form.processing ? 'PROCESANDO ORDEN...' : 'CONFIRMAR PEDIDO'}
                                </BrushButton>
                            </div>
                        </div>
                    </div>
                </form>
            </section>
        </UrbanStoreLayout>
    );
}
