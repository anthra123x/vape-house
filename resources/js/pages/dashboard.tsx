import { AccountAddressesPanel } from '@/components/account/AccountAddressesPanel';
import { AccountKpiGrid } from '@/components/account/AccountKpiGrid';
import { AccountOrdersList } from '@/components/account/AccountOrdersList';
import { AccountPromotionsGrid } from '@/components/account/AccountPromotionsGrid';
import { BrushLink, LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { SharedData } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { LogOut, Sparkles } from 'lucide-react';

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

    return (
        <UrbanStoreLayout>
            <Head title="Mi Cuenta · VAPRZ" />

            <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                <div className="flex flex-col justify-between gap-6 border-b-2 border-[#0D0D0C] pb-6 md:flex-row md:items-end">
                    <div>
                        <span className="inline-flex items-center gap-1.5 bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-[#C8DF2D] uppercase">
                            <Sparkles className="h-3.5 w-3.5" />
                            CUENTA VAPRZ · {user.age_verified_at ? '18+ VERIFICADO' : 'VERIFICA EDAD EN CHECKOUT'}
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

                <AccountKpiGrid
                    user={user}
                    ordersCount={orders.length}
                    loyaltyPointValueCop={store.loyaltyPointValueCop}
                    promotionsEnabled={store.promotionsEnabled}
                />

                {store.promotionsEnabled && <AccountPromotionsGrid availableCoupons={availableCoupons} giftRules={giftRules} />}

                <div className="mt-10 grid gap-8 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                        <AccountOrdersList orders={orders} />
                    </div>
                    <div className="lg:col-span-5">
                        <AccountAddressesPanel
                            recipientDefault={user.name}
                            phoneDefault={user.phone ?? ''}
                            addresses={addresses}
                            loyaltyTransactions={loyaltyTransactions}
                            promotionsEnabled={store.promotionsEnabled}
                        />
                    </div>
                </div>
            </section>
        </UrbanStoreLayout>
    );
}
