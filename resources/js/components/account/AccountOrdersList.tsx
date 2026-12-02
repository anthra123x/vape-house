import { formatCop } from '@/lib/money';
import { Link } from '@inertiajs/react';
import { Package } from 'lucide-react';

interface AccountOrdersListProps {
    orders: App.Domains.Orders.DTOs.OrderData[];
}

export function AccountOrdersList({ orders }: AccountOrdersListProps) {
    return (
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
                                <span className="bg-[#0D0D0C] px-2 py-0.5 text-[10px] font-bold text-[#C8DF2D] uppercase">{order.statusLabel}</span>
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
    );
}
