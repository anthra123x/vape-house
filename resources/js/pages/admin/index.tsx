import { AdminInventoryTab } from '@/components/admin/AdminInventoryTab';
import { AdminMetricsGrid } from '@/components/admin/AdminMetricsGrid';
import { AdminOrdersTab } from '@/components/admin/AdminOrdersTab';
import { AdminPromotionsTab } from '@/components/admin/AdminPromotionsTab';
import { AdminShippingTab } from '@/components/admin/AdminShippingTab';
import { AdminMetrics, AdminOptionItem, AdminProductRow, AdminTab, AdminVariantRow } from '@/components/admin/types';
import { LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { Head } from '@inertiajs/react';
import { Boxes, Gift, PackageCheck, Truck } from 'lucide-react';
import { useState } from 'react';

interface AdminIndexProps {
    metrics: AdminMetrics;
    recentOrders: App.Domains.Orders.DTOs.OrderData[];
    shippingRates: App.Domains.Shipping.DTOs.ShippingRateData[];
    coupons: App.Domains.Promotions.DTOs.CouponData[];
    giftRules: App.Domains.Promotions.DTOs.GiftRuleData[];
    allVariants: AdminVariantRow[];
    adminProducts: AdminProductRow[];
    brands: App.Domains.Catalog.DTOs.BrandData[];
    categories: App.Domains.Catalog.DTOs.CategoryData[];
    orderStatuses: AdminOptionItem[];
    productTypes: AdminOptionItem[];
}

export default function AdminIndex({
    metrics,
    recentOrders,
    shippingRates,
    coupons,
    giftRules,
    allVariants,
    adminProducts,
    brands,
    categories,
    orderStatuses,
    productTypes,
}: AdminIndexProps) {
    const [tab, setTab] = useState<AdminTab>('orders');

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

                <AdminMetricsGrid metrics={metrics} />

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

                {tab === 'orders' && <AdminOrdersTab recentOrders={recentOrders} orderStatuses={orderStatuses} />}

                {tab === 'shipping' && <AdminShippingTab shippingRates={shippingRates} />}

                {tab === 'promotions' && <AdminPromotionsTab coupons={coupons} giftRules={giftRules} allVariants={allVariants} />}

                {tab === 'inventory' && (
                    <AdminInventoryTab
                        allVariants={allVariants}
                        adminProducts={adminProducts}
                        brands={brands}
                        categories={categories}
                        productTypes={productTypes}
                    />
                )}
            </section>
        </UrbanStoreLayout>
    );
}
