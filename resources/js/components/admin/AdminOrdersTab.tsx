import { AdminOptionItem } from '@/components/admin/types';
import { formatCop } from '@/lib/money';
import { SharedData } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';

interface AdminOrdersTabProps {
    recentOrders: App.Domains.Orders.DTOs.OrderData[];
    orderStatuses: AdminOptionItem[];
}

export function AdminOrdersTab({ recentOrders, orderStatuses }: AdminOrdersTabProps) {
    const { errors } = usePage<SharedData & { errors?: Record<string, string> }>().props;
    const [trackingDrafts, setTrackingDrafts] = useState<Record<number, string>>({});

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

    return (
        <div className="mt-6 space-y-4">
            {errors?.status && (
                <div className="border-2 border-[#B91C1C] bg-[#FEE2E2] px-4 py-3 text-xs font-semibold text-[#7F1D1D]">{errors.status}</div>
            )}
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
                                    {order.documentId ? ` · Doc ${order.documentType ?? 'CC'} ${order.documentId}` : ''}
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
    );
}
