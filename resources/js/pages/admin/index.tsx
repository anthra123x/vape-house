import { BrushButton, LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { formatCop } from '@/lib/money';
import { Head, router, useForm } from '@inertiajs/react';
import { Boxes, Gift, PackageCheck, Plus, Tag, Truck } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface AdminIndexProps {
    metrics: {
        totalRevenueCop: number;
        ordersCount: number;
        pendingOrdersCount: number;
        customersCount: number;
        productsCount: number;
    };
    lowStockVariants: Array<{
        id: number;
        sku: string;
        productName: string;
        flavor: string;
        nicotineMg: number;
        priceCop: number;
        stockQuantity: number;
    }>;
    recentOrders: App.Domains.Orders.DTOs.OrderData[];
    shippingRates: App.Domains.Shipping.DTOs.ShippingRateData[];
    coupons: App.Domains.Promotions.DTOs.CouponData[];
    giftRules: App.Domains.Promotions.DTOs.GiftRuleData[];
    allVariants: Array<{
        id: number;
        label: string;
        sku: string;
        priceCop: number;
        stockQuantity: number;
    }>;
    brands: App.Domains.Catalog.DTOs.BrandData[];
    categories: App.Domains.Catalog.DTOs.CategoryData[];
    orderStatuses: Array<{ value: string; label: string }>;
    productTypes: Array<{ value: string; label: string }>;
}

type AdminTab = 'orders' | 'shipping' | 'promotions' | 'inventory';

export default function AdminIndex({
    metrics,
    recentOrders,
    shippingRates,
    coupons,
    giftRules,
    allVariants,
    brands,
    categories,
    orderStatuses,
    productTypes,
}: AdminIndexProps) {
    const [tab, setTab] = useState<AdminTab>('orders');
    const [trackingDrafts, setTrackingDrafts] = useState<Record<number, string>>({});
    const [stockDrafts, setStockDrafts] = useState<Record<number, number>>({});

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

    const productForm = useForm({
        name: '',
        brand_id: brands[0]?.id ?? 0,
        category_id: categories[0]?.id ?? 0,
        product_type: productTypes[0]?.value ?? 'disposable',
        tagline: '',
        description: '',
        puffs_count: '10000',
        battery_mah: '650',
        capacity_ml: '16.0',
        coil_resistance: '1.0 Ω Mesh',
        image_path: '/images/products/vape-disposable.webp',
        badge_text: 'NEW DROP',
        is_featured: true,
        flavor: 'Menta Polar',
        nicotine_mg: 50,
        price_cop: 68000,
        compare_at_price_cop: '',
        stock_quantity: 25,
    });

    const handleUpdateOrder = (order: App.Domains.Orders.DTOs.OrderData, nextStatus: string) => {
        router.patch(
            route('admin.orders.status', order.id),
            {
                status: nextStatus,
                tracking_code: trackingDrafts[order.id] ?? order.trackingCode ?? '',
            },
            { preserveScroll: true },
        );
    };

    const handleAdjustStock = (variantId: number, currentStock: number) => {
        const nextQty = stockDrafts[variantId] ?? currentStock;
        router.patch(
            route('admin.inventory.adjust', variantId),
            {
                stock_quantity: nextQty,
                reason: 'Ajuste manual desde Admin VAPRZ',
            },
            { preserveScroll: true },
        );
    };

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

    const handleCreateProduct = (e: FormEvent) => {
        e.preventDefault();
        productForm.post(route('admin.products.store'), {
            preserveScroll: true,
            onSuccess: () => productForm.reset('name', 'tagline', 'description'),
        });
    };

    return (
        <UrbanStoreLayout>
            <Head title="Panel Admin · VAPRZ" />

            <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                <div className="border-b-2 border-[#0D0D0C] pb-5">
                    <span className="bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-[#C8DF2D] uppercase">
                        OPERACIONES · COP
                    </span>
                    <h1 className="font-display mt-2 text-4xl uppercase sm:text-5xl">
                        PANEL <LimeHighlight>ADMIN</LimeHighlight>
                    </h1>
                </div>

                {/* Metrics */}
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="border-2 border-[#0D0D0C] bg-[#0D0D0C] p-5 text-[#EAE8E0]">
                        <p className="text-[11px] font-bold text-[#A6A49B] uppercase">VENTAS TOTALES</p>
                        <p className="font-display mt-2 text-3xl text-[#C8DF2D]">{formatCop(metrics.totalRevenueCop, false)}</p>
                        <p className="text-xs text-[#A6A49B]">COP acumuladas</p>
                    </div>
                    <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5">
                        <p className="text-[11px] font-bold text-[#57564F] uppercase">ÓRDENES PENDIENTES</p>
                        <p className="font-display mt-2 text-3xl">{metrics.pendingOrdersCount}</p>
                        <p className="text-xs text-[#57564F]">De {metrics.ordersCount} órdenes</p>
                    </div>
                    <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5">
                        <p className="text-[11px] font-bold text-[#57564F] uppercase">CLIENTES REGISTRADOS</p>
                        <p className="font-display mt-2 text-3xl">{metrics.customersCount}</p>
                        <p className="text-xs text-[#57564F]">Cuentas activas Club VAPRZ</p>
                    </div>
                    <div className="border-2 border-[#0D0D0C] bg-[#C8DF2D] p-5 text-[#0D0D0C]">
                        <p className="text-[11px] font-bold uppercase">PRODUCTOS ACTIVOS</p>
                        <p className="font-display mt-2 text-3xl">{metrics.productsCount}</p>
                        <p className="text-xs font-semibold">Referencias en vitrina</p>
                    </div>
                </div>

                {/* Tabs */}
                <div className="mt-8 flex flex-wrap gap-2 border-b-2 border-[#0D0D0C] pb-4">
                    {[
                        { id: 'orders', label: 'Órdenes & Despachos', icon: PackageCheck },
                        { id: 'shipping', label: 'Tarifas de Envío', icon: Truck },
                        { id: 'promotions', label: 'Cupones & Regalos', icon: Gift },
                        { id: 'inventory', label: 'Inventario & Catálogo', icon: Boxes },
                    ].map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => setTab(id as AdminTab)}
                            className={`inline-flex cursor-pointer items-center gap-2 border-2 border-[#0D0D0C] px-4 py-2 text-xs font-bold uppercase ${
                                tab === id ? 'bg-[#0D0D0C] text-[#C8DF2D]' : 'bg-[#F4F2EA] text-[#0D0D0C] hover:bg-[#DFDDD3]'
                            }`}
                        >
                            <Icon className="h-4 w-4" />
                            {label}
                        </button>
                    ))}
                </div>

                {/* ORDERS TAB */}
                {tab === 'orders' && (
                    <div className="mt-6 space-y-4">
                        {recentOrders.length === 0 ? (
                            <p className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6 text-sm text-[#57564F]">Aún no hay órdenes registradas.</p>
                        ) : (
                            recentOrders.map((order) => (
                                <div key={order.id} className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5 text-xs">
                                    <div className="flex flex-wrap items-center justify-between gap-4">
                                        <div>
                                            <span className="font-display text-2xl">{order.orderNumber}</span>
                                            <p className="text-[#57564F]">
                                                {order.customerName} ({order.customerEmail}) · {order.shippingCarrier} ·{' '}
                                                <strong>{formatCop(order.totalCop)}</strong>
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <input
                                                type="text"
                                                placeholder="Número de guía"
                                                value={trackingDrafts[order.id] ?? order.trackingCode ?? ''}
                                                onChange={(e) =>
                                                    setTrackingDrafts((prev) => ({
                                                        ...prev,
                                                        [order.id]: e.target.value,
                                                    }))
                                                }
                                                className="border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-1.5 text-xs"
                                            />
                                            <select
                                                value={order.status}
                                                onChange={(e) => handleUpdateOrder(order, e.target.value)}
                                                className="border-2 border-[#0D0D0C] bg-[#C8DF2D] px-3 py-1.5 font-bold uppercase"
                                            >
                                                {orderStatuses.map((s) => (
                                                    <option key={s.value} value={s.value}>
                                                        {s.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* SHIPPING RATES TAB */}
                {tab === 'shipping' && (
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
                                            {rate.freeShippingThresholdCop ? formatCop(rate.freeShippingThresholdCop) : 'No aplica'} ·{' '}
                                            {rate.estimatedDaysMin}–{rate.estimatedDaysMax} días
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
                )}

                {/* PROMOTIONS TAB */}
                {tab === 'promotions' && (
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
                )}

                {/* INVENTORY & NEW PRODUCT TAB */}
                {tab === 'inventory' && (
                    <div className="mt-6 grid gap-8 lg:grid-cols-12">
                        <div className="space-y-2.5 lg:col-span-7">
                            <h2 className="font-display text-2xl uppercase">Control de Stock por SKU</h2>
                            {allVariants.map((v) => (
                                <div
                                    key={v.id}
                                    className="flex flex-wrap items-center justify-between gap-3 border border-[#0D0D0C] bg-[#F4F2EA] p-3 text-xs"
                                >
                                    <div className="min-w-0">
                                        <p className="font-bold">{v.label}</p>
                                        <p className="text-[#57564F]">
                                            SKU {v.sku} · {formatCop(v.priceCop)}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            min={0}
                                            value={stockDrafts[v.id] ?? v.stockQuantity}
                                            onChange={(e) =>
                                                setStockDrafts((prev) => ({
                                                    ...prev,
                                                    [v.id]: Number(e.target.value),
                                                }))
                                            }
                                            className="w-20 border border-[#0D0D0C] bg-[#EAE8E0] px-2 py-1 text-center font-bold"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => handleAdjustStock(v.id, v.stockQuantity)}
                                            className="cursor-pointer bg-[#0D0D0C] px-3 py-1.5 font-bold text-[#C8DF2D] uppercase"
                                        >
                                            GUARDAR
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <form onSubmit={handleCreateProduct} className="space-y-3 border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5 text-xs lg:col-span-5">
                            <h3 className="font-display text-2xl uppercase">Publicar Nuevo Producto</h3>
                            <input
                                type="text"
                                placeholder="Nombre del producto"
                                value={productForm.data.name}
                                onChange={(e) => productForm.setData('name', e.target.value)}
                                className="w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                                required
                            />
                            <div className="grid grid-cols-2 gap-2">
                                <select
                                    value={productForm.data.brand_id}
                                    onChange={(e) => productForm.setData('brand_id', Number(e.target.value))}
                                    className="border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-2"
                                >
                                    {brands.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.name}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={productForm.data.category_id}
                                    onChange={(e) => productForm.setData('category_id', Number(e.target.value))}
                                    className="border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-2"
                                >
                                    {categories.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <textarea
                                placeholder="Descripción técnica"
                                value={productForm.data.description}
                                onChange={(e) => productForm.setData('description', e.target.value)}
                                rows={3}
                                className="w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                                required
                            />
                            <div className="grid grid-cols-2 gap-2">
                                <input
                                    type="text"
                                    placeholder="Sabor inicial"
                                    value={productForm.data.flavor}
                                    onChange={(e) => productForm.setData('flavor', e.target.value)}
                                    className="border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                                    required
                                />
                                <input
                                    type="number"
                                    placeholder="Precio COP"
                                    value={productForm.data.price_cop}
                                    onChange={(e) => productForm.setData('price_cop', Number(e.target.value))}
                                    className="border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                                    required
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <input
                                    type="number"
                                    placeholder="Stock inicial"
                                    value={productForm.data.stock_quantity}
                                    onChange={(e) => productForm.setData('stock_quantity', Number(e.target.value))}
                                    className="border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                                    required
                                />
                                <select
                                    value={productForm.data.image_path}
                                    onChange={(e) => productForm.setData('image_path', e.target.value)}
                                    className="border border-[#0D0D0C] bg-[#EAE8E0] px-2 py-2"
                                >
                                    <option value="/images/products/vape-disposable.webp">Foto Desechable</option>
                                    <option value="/images/products/vape-pod.webp">Foto Pod Kit</option>
                                    <option value="/images/products/vape-eliquid.webp">Foto E-Liquid</option>
                                    <option value="/images/products/vape-accessories.webp">Foto Accesorios</option>
                                </select>
                            </div>
                            <BrushButton type="submit" disabled={productForm.processing} className="w-full">
                                PUBLICAR DROP
                            </BrushButton>
                        </form>
                    </div>
                )}
            </section>
        </UrbanStoreLayout>
    );
}
