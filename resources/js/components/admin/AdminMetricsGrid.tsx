import { AdminMetrics } from '@/components/admin/types';
import { formatCop } from '@/lib/money';

interface AdminMetricsGridProps {
    metrics: AdminMetrics;
}

export function AdminMetricsGrid({ metrics }: AdminMetricsGridProps) {
    return (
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
                <p className="text-xs text-[#57564F]">Cuentas activas 18+</p>
            </div>
            <div className="border-2 border-[#0D0D0C] bg-[#C8DF2D] p-5 text-[#0D0D0C]">
                <p className="text-[11px] font-bold uppercase">PRODUCTOS ACTIVOS</p>
                <p className="font-display mt-2 text-3xl">{metrics.productsCount}</p>
                <p className="text-xs font-semibold">Referencias en vitrina</p>
            </div>
        </div>
    );
}
