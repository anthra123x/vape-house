import { BrushButton, BrushLink, LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { formatCop } from '@/lib/money';
import { SharedData } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Gift, LogOut, MapPin, Package, Plus, ShieldCheck, Sparkles, Tag, Trash2 } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface DashboardProps {
    orders: App.Domains.Orders.DTOs.OrderData[];
    addresses: App.Domains.Identity.DTOs.UserAddressData[];
    loyaltyTransactions: App.Domains.Promotions.DTOs.LoyaltyTransactionData[];
    availableCoupons: App.Domains.Promotions.DTOs.CouponData[];
    giftRules: App.Domains.Promotions.DTOs.GiftRuleData[];
}

export default function Dashboard({ orders, addresses, loyaltyTransactions, availableCoupons, giftRules }: DashboardProps) {
    const { auth, store } = usePage<SharedData>().props;
    const user = auth.user!;
    const [showAddressForm, setShowAddressForm] = useState(false);

    const addressForm = useForm({
        label: 'Casa',
        recipient_name: user.name,
        phone: user.phone ?? '',
        department: 'Bogotá D.C.',
        city: 'Bogotá',
        address_line: '',
        neighborhood: '',
        notes: '',
        is_default: true,
    });

    const handleSaveAddress = (e: FormEvent) => {
        e.preventDefault();
        addressForm.post(route('addresses.store'), {
            preserveScroll: true,
            onSuccess: () => {
                addressForm.reset('address_line', 'neighborhood', 'notes');
                setShowAddressForm(false);
            },
        });
    };

    const handleApplyCouponFromAccount = (code: string) => {
        router.post(route('cart.coupon.apply'), { code }, { preserveScroll: true });
    };

    return (
        <UrbanStoreLayout>
            <Head title="Mi Cuenta · Club VAPRZ" />

            <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                {/* Account Header */}
                <div className="flex flex-col justify-between gap-6 border-b-2 border-[#0D0D0C] pb-6 md:flex-row md:items-end">
                    <div>
                        <span className="inline-flex items-center gap-1.5 bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-[#C8DF2D] uppercase">
                            <Sparkles className="h-3.5 w-3.5" />
                            CLUB VAPRZ · {user.age_verified_at ? '18+ VERIFICADO' : 'VERIFICA EDAD EN CHECKOUT'}
                        </span>
                        <h1 className="font-display mt-3 text-4xl uppercase sm:text-5xl">
                            HOLA, <LimeHighlight>{user.name}</LimeHighlight>
                        </h1>
                        <p className="mt-1 text-xs text-[#57564F]">{user.email}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {user.isAdmin && (
                            <BrushLink href={route('admin.index')} variant="lime">
                                PANEL ADMIN
                            </BrushLink>
                        )}
                        <BrushLink href={route('catalog.index')}>IR AL CATÁLOGO</BrushLink>
                        <button
                            type="button"
                            onClick={() => router.post(route('logout'))}
                            className="inline-flex cursor-pointer items-center gap-1.5 border-2 border-[#0D0D0C] bg-[#F4F2EA] px-4 py-2.5 text-xs font-bold uppercase hover:bg-[#DFDDD3]"
                        >
                            <LogOut className="h-3.5 w-3.5" /> Salir
                        </button>
                    </div>
                </div>

                {/* KPI Cards */}
                <div className="mt-8 grid gap-4 sm:grid-cols-3">
                    <div className="border-2 border-[#0D0D0C] bg-[#0D0D0C] p-5 text-[#EAE8E0] shadow-[6px_6px_0px_0px_#C8DF2D]">
                        <p className="text-[11px] font-bold tracking-widest text-[#A6A49B] uppercase">PUNTOS DISPONIBLES</p>
                        <p className="font-display mt-2 text-4xl text-[#C8DF2D]">{user.loyalty_points} PTS</p>
                        <p className="mt-1 text-xs text-[#A6A49B]">
                            Equivale a {formatCop(user.loyalty_points * store.loyaltyPointValueCop)} en descuento
                        </p>
                    </div>

                    <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5">
                        <p className="text-[11px] font-bold tracking-widest text-[#57564F] uppercase">TOTAL ACUMULADO</p>
                        <p className="font-display mt-2 text-4xl text-[#0D0D0C]">{formatCop(user.lifetime_spent_cop, false)}</p>
                        <p className="mt-1 text-xs text-[#57564F]">COP en compras confirmadas</p>
                    </div>

                    <div className="border-2 border-[#0D0D0C] bg-[#C8DF2D] p-5 text-[#0D0D0C]">
                        <p className="text-[11px] font-bold tracking-widest uppercase">ÓRDENES REALIZADAS</p>
                        <p className="font-display mt-2 text-4xl">{orders.length}</p>
                        <p className="mt-1 text-xs font-semibold">Con beneficios y regalos activos</p>
                    </div>
                </div>

                {/* Member Coupons & Gift Rules */}
                <div className="mt-10 grid gap-6 lg:grid-cols-2">
                    <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
                        <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                            <Tag className="h-5 w-5" /> Cupones para tu Cuenta
                        </h2>
                        <div className="mt-4 space-y-3">
                            {availableCoupons.map((coupon) => (
                                <div
                                    key={coupon.id}
                                    className="flex items-center justify-between gap-3 border border-[#0D0D0C]/30 bg-[#EAE8E0] p-3.5"
                                >
                                    <div>
                                        <span className="bg-[#0D0D0C] px-2 py-0.5 text-xs font-bold text-[#C8DF2D]">{coupon.code}</span>
                                        <p className="mt-1 text-xs font-bold">{coupon.name}</p>
                                        <p className="text-[11px] text-[#57564F]">
                                            {coupon.description || `Mínimo ${formatCop(coupon.minOrderCop)}`}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleApplyCouponFromAccount(coupon.code)}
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

                {/* Orders + Addresses */}
                <div className="mt-10 grid gap-8 lg:grid-cols-12">
                    {/* Orders */}
                    <div className="lg:col-span-7">
                        <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
                            <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                                <Package className="h-5 w-5" /> Historial de Pedidos
                            </h2>

                            {orders.length === 0 ? (
                                <p className="mt-4 text-sm text-[#57564F]">Todavía no tienes pedidos. ¡Explora los drops y haz tu primera compra!</p>
                            ) : (
                                <div className="mt-4 space-y-3">
                                    {orders.map((order) => (
                                        <Link
                                            key={order.id}
                                            href={route('checkout.order', order.id)}
                                            className="block border border-[#0D0D0C]/30 bg-[#EAE8E0] p-4 transition-colors hover:border-[#0D0D0C]"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="font-bold">{order.orderNumber}</span>
                                                <span className="bg-[#0D0D0C] px-2 py-0.5 text-[10px] font-bold text-[#C8DF2D] uppercase">
                                                    {order.statusLabel}
                                                </span>
                                            </div>
                                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#57564F]">
                                                <span>
                                                    {order.items.length} ítem(s) · {order.shippingCarrier}
                                                </span>
                                                <span className="font-bold text-[#0D0D0C]">{formatCop(order.totalCop)}</span>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Saved Addresses + Loyalty History */}
                    <div className="space-y-6 lg:col-span-5">
                        <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
                            <div className="flex items-center justify-between">
                                <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                                    <MapPin className="h-5 w-5" /> Mis Direcciones
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setShowAddressForm((v) => !v)}
                                    className="inline-flex cursor-pointer items-center gap-1 bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold text-[#C8DF2D] uppercase"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Nueva
                                </button>
                            </div>

                            {showAddressForm && (
                                <form onSubmit={handleSaveAddress} className="mt-4 space-y-3 border border-[#0D0D0C] bg-[#EAE8E0] p-4 text-xs">
                                    <div className="grid grid-cols-2 gap-2">
                                        <input
                                            type="text"
                                            placeholder="Etiqueta (Casa, Oficina)"
                                            value={addressForm.data.label}
                                            onChange={(e) => addressForm.setData('label', e.target.value)}
                                            className="border border-[#0D0D0C] bg-[#F4F2EA] px-2.5 py-1.5"
                                            required
                                        />
                                        <input
                                            type="text"
                                            placeholder="Celular"
                                            value={addressForm.data.phone}
                                            onChange={(e) => addressForm.setData('phone', e.target.value)}
                                            className="border border-[#0D0D0C] bg-[#F4F2EA] px-2.5 py-1.5"
                                            required
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <input
                                            type="text"
                                            placeholder="Departamento"
                                            value={addressForm.data.department}
                                            onChange={(e) => addressForm.setData('department', e.target.value)}
                                            className="border border-[#0D0D0C] bg-[#F4F2EA] px-2.5 py-1.5"
                                            required
                                        />
                                        <input
                                            type="text"
                                            placeholder="Ciudad"
                                            value={addressForm.data.city}
                                            onChange={(e) => addressForm.setData('city', e.target.value)}
                                            className="border border-[#0D0D0C] bg-[#F4F2EA] px-2.5 py-1.5"
                                            required
                                        />
                                    </div>
                                    <input
                                        type="text"
                                        placeholder="Dirección completa"
                                        value={addressForm.data.address_line}
                                        onChange={(e) => addressForm.setData('address_line', e.target.value)}
                                        className="w-full border border-[#0D0D0C] bg-[#F4F2EA] px-2.5 py-1.5"
                                        required
                                    />
                                    <BrushButton type="submit" disabled={addressForm.processing} className="w-full py-2">
                                        GUARDAR DIRECCIÓN
                                    </BrushButton>
                                </form>
                            )}

                            <div className="mt-4 space-y-2.5">
                                {addresses.map((addr) => (
                                    <div
                                        key={addr.id}
                                        className="flex items-start justify-between gap-2 border border-[#0D0D0C]/25 bg-[#EAE8E0] p-3 text-xs"
                                    >
                                        <div>
                                            <p className="font-bold uppercase">
                                                {addr.label}{' '}
                                                {addr.isDefault && <span className="ml-1 bg-[#C8DF2D] px-1.5 py-0.5 text-[10px]">PRINCIPAL</span>}
                                            </p>
                                            <p className="mt-0.5 text-[#57564F]">
                                                {addr.addressLine} · {addr.city}, {addr.department}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {!addr.isDefault && (
                                                <button
                                                    type="button"
                                                    onClick={() => router.patch(route('addresses.default', addr.id))}
                                                    className="cursor-pointer text-[10px] font-bold uppercase underline"
                                                >
                                                    Principal
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => router.delete(route('addresses.destroy', addr.id))}
                                                className="cursor-pointer text-[#57564F] hover:text-[#B91C1C]"
                                                aria-label="Eliminar dirección"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
                            <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                                <ShieldCheck className="h-5 w-5" /> Movimientos de Puntos
                            </h2>
                            <div className="mt-4 space-y-2 text-xs">
                                {loyaltyTransactions.length === 0 ? (
                                    <p className="text-[#57564F]">Sin movimientos registrados todavía.</p>
                                ) : (
                                    loyaltyTransactions.map((tx) => (
                                        <div key={tx.id} className="flex items-center justify-between border-b border-[#0D0D0C]/15 pb-2">
                                            <span>{tx.description}</span>
                                            <span className={`font-bold ${tx.pointsDelta >= 0 ? 'text-[#0D0D0C]' : 'text-[#B91C1C]'}`}>
                                                {tx.pointsDelta >= 0 ? `+${tx.pointsDelta}` : tx.pointsDelta} pts
                                            </span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </UrbanStoreLayout>
    );
}
