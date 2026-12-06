import { CheckoutAddressSection, CheckoutFormData } from '@/components/checkout/CheckoutAddressSection';
import { CheckoutPaymentAgeSection } from '@/components/checkout/CheckoutPaymentAgeSection';
import { CheckoutShippingSection } from '@/components/checkout/CheckoutShippingSection';
import { CheckoutSummaryCard } from '@/components/checkout/CheckoutSummaryCard';
import { LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { SharedData } from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';

interface CheckoutProps {
    addresses: App.Domains.Identity.DTOs.UserAddressData[];
    shippingQuotes: App.Domains.Shipping.DTOs.ShippingQuoteData[];
    maxRedeemablePoints: number;
    idempotencyKey: string;
    paymentMethods: Array<{ value: string; label: string; enabled: boolean }>;
    defaultPaymentMethod: string;
    userDocumentType: string;
    userDocumentId: string;
    userBirthDate: string;
}

export default function CheckoutIndex({
    addresses,
    shippingQuotes,
    maxRedeemablePoints,
    idempotencyKey,
    paymentMethods,
    defaultPaymentMethod,
    userDocumentType,
    userDocumentId,
    userBirthDate,
}: CheckoutProps) {
    const { auth, cart, store } = usePage<SharedData>().props;
    const user = auth.user!;
    const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;

    const [selectedAddressId, setSelectedAddressId] = useState<number | 'new'>(defaultAddress ? defaultAddress.id : 'new');

    const form = useForm<CheckoutFormData>({
        idempotency_key: idempotencyKey,
        shipping_rate_id: shippingQuotes[0]?.rateId ?? 0,
        payment_method: defaultPaymentMethod || paymentMethods[0]?.value || 'contraentrega',
        recipient_name: defaultAddress?.recipientName ?? user.name,
        phone: defaultAddress?.phone ?? user.phone ?? '',
        document_type: userDocumentType || 'CC',
        document_id: userDocumentId || '',
        department: defaultAddress?.department ?? 'Bogotá D.C.',
        city: defaultAddress?.city ?? 'Bogotá',
        address_line: defaultAddress?.addressLine ?? '',
        neighborhood: defaultAddress?.neighborhood ?? '',
        notes: defaultAddress?.notes ?? '',
        birth_date: userBirthDate || '',
        points_to_redeem: 0,
        save_address: !defaultAddress,
        address_label: 'Principal',
        confirm_age: Boolean(user.age_verified_at),
        accept_legal: false,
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

    const handleSelectNewAddress = () => {
        setSelectedAddressId('new');
        form.setData((prev) => ({
            ...prev,
            address_line: '',
            neighborhood: '',
            save_address: true,
        }));
    };

    const selectedQuote = useMemo(
        () => shippingQuotes.find((q) => q.rateId === Number(form.data.shipping_rate_id)) ?? shippingQuotes[0],
        [shippingQuotes, form.data.shipping_rate_id],
    );

    const lastRequestedZoneRef = useRef(`${form.data.department}|${form.data.city}`);

    useEffect(() => {
        const nextZone = `${form.data.department}|${form.data.city}`;
        if (nextZone === lastRequestedZoneRef.current) {
            return;
        }

        const timer = window.setTimeout(() => {
            lastRequestedZoneRef.current = nextZone;
            router.get(
                route('checkout.index'),
                {
                    department: form.data.department,
                    city: form.data.city,
                },
                {
                    only: ['shippingQuotes'],
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                },
            );
        }, 250);

        return () => window.clearTimeout(timer);
    }, [form.data.department, form.data.city]);

    const { setData } = form;

    useEffect(() => {
        const currentValid = shippingQuotes.some((q) => q.rateId === Number(form.data.shipping_rate_id));
        if (!currentValid) {
            setData('shipping_rate_id', shippingQuotes[0]?.rateId ?? 0);
        }
    }, [shippingQuotes, form.data.shipping_rate_id, setData]);

    const afterDiscount = Math.max(0, cart.subtotalCop - cart.discountCop);
    const shippingCost = selectedQuote?.effectiveCostCop ?? 0;
    const pointsDiscountCop = store.promotionsEnabled
        ? Math.min(maxRedeemablePoints, Number(form.data.points_to_redeem || 0)) * store.loyaltyPointValueCop
        : 0;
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
                    <p className="text-[11px] font-bold tracking-[0.18em] text-[#57564F] uppercase">
                        PEDIDO SEGURO · COLOMBIA (COP · IVA {store.ivaRate}% INCL.)
                    </p>
                    <h1 className="font-display mt-1 text-4xl uppercase sm:text-5xl">
                        FINALIZAR <LimeHighlight>COMPRA</LimeHighlight>
                    </h1>
                </div>

                <form onSubmit={handleSubmit} className="mt-8 grid gap-10 lg:grid-cols-12">
                    <div className="space-y-8 lg:col-span-7">
                        <CheckoutAddressSection
                            addresses={addresses}
                            selectedAddressId={selectedAddressId}
                            data={form.data}
                            errors={allErrors}
                            onSelectAddress={handleSelectSavedAddress}
                            onSelectNewAddress={handleSelectNewAddress}
                            onChangeField={(field, value) => form.setData(field, value)}
                        />

                        <CheckoutShippingSection
                            shippingQuotes={shippingQuotes}
                            selectedRateId={form.data.shipping_rate_id}
                            error={allErrors.shipping_rate_id}
                            onSelectRate={(rateId) => form.setData('shipping_rate_id', rateId)}
                        />

                        <CheckoutPaymentAgeSection
                            paymentMethods={paymentMethods}
                            user={user}
                            store={store}
                            maxRedeemablePoints={maxRedeemablePoints}
                            pointsDiscountCop={pointsDiscountCop}
                            data={form.data}
                            errors={allErrors}
                            onChangeField={(field, value) => form.setData(field, value)}
                        />
                    </div>

                    <div className="lg:col-span-5">
                        <CheckoutSummaryCard
                            cart={cart}
                            selectedQuote={selectedQuote}
                            shippingCost={shippingCost}
                            pointsDiscountCop={pointsDiscountCop}
                            finalTotalCop={finalTotalCop}
                            ivaRate={store.ivaRate}
                            promotionsEnabled={store.promotionsEnabled}
                            processing={form.processing}
                            errorMessage={allErrors.stock || allErrors.cart || allErrors.domain}
                        />
                    </div>
                </form>
            </section>
        </UrbanStoreLayout>
    );
}
