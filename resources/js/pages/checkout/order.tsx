import { BrushButton, BrushLink, LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { formatCop } from '@/lib/money';
import { SharedData } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { CheckCircle2, Gift, Package, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { useState } from 'react';

interface OrderShowProps {
    order: App.Domains.Orders.DTOs.OrderData;
    paymentInfo: App.Domains.Payments.DTOs.PaymentInitResultData;
    canConfirmSandboxPayment: boolean;
}

export default function CheckoutOrderShow({ order, paymentInfo, canConfirmSandboxPayment }: OrderShowProps) {
    const { store } = usePage<SharedData>().props;
    const [confirming, setConfirming] = useState(false);

    const handleConfirmSandboxPayment = () => {
        setConfirming(true);
        router.post(
            route('checkout.confirm-payment', order.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setConfirming(false),
            },
        );
    };

    const isPaid = order.paymentStatus === 'approved';
    const docSummary = order.documentId ? `${order.documentType ?? 'CC'} ${order.documentId}` : 'Cédula física original';

    return (
        <UrbanStoreLayout>
            <Head title={`Orden ${order.orderNumber}`} />

            <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
                <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6 shadow-[10px_10px_0px_0px_#0D0D0C] sm:p-8">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0D0D0C] pb-6">
                        <div>
                            <span className="inline-flex items-center gap-1.5 bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-[#C8DF2D] uppercase">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                ORDEN REGISTRADA
                            </span>
                            <h1 className="font-display mt-3 text-4xl uppercase sm:text-5xl">
                                <LimeHighlight>{order.orderNumber}</LimeHighlight>
                            </h1>
                            <p className="mt-2 text-xs text-[#57564F]">
                                Estado: <strong className="text-[#0D0D0C] uppercase">{order.statusLabel}</strong> · Pago:{' '}
                                <strong className="text-[#0D0D0C] uppercase">{order.paymentMethodLabel}</strong>
                            </p>
                        </div>

                        <div className="text-right">
                            <p className="text-[11px] font-bold text-[#57564F] uppercase">TOTAL (IVA {order.taxRatePercent}% INCL.)</p>
                            <p className="font-display text-4xl text-[#0D0D0C]">{formatCop(order.totalCop)}</p>
                            <p className="text-[11px] text-[#57564F]">IVA incluido: {formatCop(order.taxCop)}</p>
                            {store.promotionsEnabled && order.pointsEarned > 0 && (
                                <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold">
                                    <Sparkles className="h-3.5 w-3.5" />
                                    {isPaid ? `Ganaste +${order.pointsEarned} pts` : `Ganarás +${order.pointsEarned} pts al pagar`}
                                </p>
                            )}
                        </div>
                    </div>

                    {!isPaid && order.status !== 'cancelled' && (
                        <div className="mt-6 flex flex-col justify-between gap-4 border-2 border-[#0D0D0C] bg-[#C8DF2D] p-5 sm:flex-row sm:items-center">
                            <div className="text-xs text-[#0D0D0C]">
                                <p className="font-bold uppercase">Pago pendiente · Ref {paymentInfo.reference}</p>
                                <p className="mt-1">{paymentInfo.instructions}</p>
                            </div>
                            {canConfirmSandboxPayment && paymentInfo.isSandbox && (
                                <BrushButton type="button" onClick={handleConfirmSandboxPayment} disabled={confirming}>
                                    {confirming ? 'CONFIRMANDO...' : 'SIMULAR PAGO APROBADO'}
                                </BrushButton>
                            )}
                        </div>
                    )}

                    {order.status === 'cancelled' && (
                        <div className="mt-6 border-2 border-[#B91C1C] bg-[#FEE2E2] p-4 text-xs text-[#7F1D1D]">
                            <p className="font-bold uppercase">Orden cancelada</p>
                            {order.cancellationReason && <p className="mt-1">{order.cancellationReason}</p>}
                        </div>
                    )}

                    <div className="mt-5 flex items-start gap-2.5 border border-[#0D0D0C] bg-[#DFDDD3] p-3.5 text-xs text-[#1D1D1A]">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D0D0C]" />
                        <span>
                            <strong>Verificación obligatoria 18+ en entrega (SIC Res. 106801/2025):</strong> el mensajero solicitará el documento
                            original <strong>{docSummary}</strong> para entregar el paquete.
                        </span>
                    </div>

                    <div className="mt-6 grid gap-6 sm:grid-cols-2">
                        <div className="border border-[#0D0D0C]/30 bg-[#EAE8E0] p-4 text-xs">
                            <p className="flex items-center gap-1.5 font-bold uppercase">
                                <Truck className="h-4 w-4" /> Envío y Transportadora
                            </p>
                            <p className="mt-2 font-semibold">{order.shippingCarrier}</p>
                            <p className="text-[#57564F]">{order.shippingZone}</p>
                            {order.trackingCode && <p className="mt-2 bg-[#0D0D0C] px-2 py-1 font-bold text-[#C8DF2D]">Guía: {order.trackingCode}</p>}
                        </div>

                        <div className="border border-[#0D0D0C]/30 bg-[#EAE8E0] p-4 text-xs">
                            <p className="flex items-center gap-1.5 font-bold uppercase">
                                <Package className="h-4 w-4" /> Destinatario
                            </p>
                            <p className="mt-2 font-semibold">
                                {order.shippingAddressSnapshot.recipient_name} · {docSummary}
                            </p>
                            <p className="text-[#57564F]">
                                {order.shippingAddressSnapshot.address_line} ({order.shippingAddressSnapshot.neighborhood || 'N/A'})
                            </p>
                            <p className="text-[#57564F]">
                                {order.shippingAddressSnapshot.city}, {order.shippingAddressSnapshot.department} · Tel:{' '}
                                {order.shippingAddressSnapshot.phone}
                            </p>
                        </div>
                    </div>

                    <div className="mt-6 border-t border-[#0D0D0C]/20 pt-5">
                        <h2 className="text-xs font-bold tracking-[0.16em] uppercase">DETALLE DE PRODUCTOS</h2>
                        <div className="mt-3 space-y-2.5">
                            {order.items.map((item) => (
                                <div
                                    key={item.id}
                                    className="flex items-center justify-between border border-[#0D0D0C]/15 bg-[#EAE8E0] px-4 py-3 text-xs"
                                >
                                    <div>
                                        <p className="font-bold">
                                            {item.quantity}x {item.productName}{' '}
                                            {item.isGift && (
                                                <span className="ml-1 inline-flex items-center gap-1 bg-[#C8DF2D] px-2 py-0.5 text-[10px] font-bold uppercase">
                                                    <Gift className="h-3 w-3" /> REGALO
                                                </span>
                                            )}
                                        </p>
                                        <p className="text-[#57564F]">
                                            {item.variantLabel} · SKU {item.sku}
                                        </p>
                                    </div>
                                    <span className="font-bold">{item.isGift ? 'GRATIS ($0)' : formatCop(item.lineTotalCop, false)}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="mt-8 flex flex-wrap gap-4">
                        <BrushLink href={route('dashboard')}>VER MIS PEDIDOS</BrushLink>
                        <BrushLink href={route('catalog.index')} variant="lime">
                            SEGUIR COMPRANDO
                        </BrushLink>
                    </div>
                </div>
            </section>
        </UrbanStoreLayout>
    );
}
