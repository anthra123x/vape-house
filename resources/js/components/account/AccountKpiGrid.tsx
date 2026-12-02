import { formatCop } from '@/lib/money';
import { User } from '@/types';

interface AccountKpiGridProps {
    user: User;
    ordersCount: number;
    loyaltyPointValueCop: number;
    promotionsEnabled: boolean;
}

export function AccountKpiGrid({ user, ordersCount, loyaltyPointValueCop, promotionsEnabled }: AccountKpiGridProps) {
    return (
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {promotionsEnabled ? (
                <div className="border-2 border-[#0D0D0C] bg-[#0D0D0C] p-5 text-[#EAE8E0] shadow-[6px_6px_0px_0px_#C8DF2D]">
                    <p className="text-[11px] font-bold tracking-widest text-[#A6A49B] uppercase">PUNTOS DISPONIBLES</p>
                    <p className="font-display mt-2 text-4xl text-[#C8DF2D]">{user.loyalty_points} PTS</p>
                    <p className="mt-1 text-xs text-[#A6A49B]">Equivale a {formatCop(user.loyalty_points * loyaltyPointValueCop)} en descuento</p>
                </div>
            ) : (
                <div className="border-2 border-[#0D0D0C] bg-[#0D0D0C] p-5 text-[#EAE8E0] shadow-[6px_6px_0px_0px_#C8DF2D]">
                    <p className="text-[11px] font-bold tracking-widest text-[#A6A49B] uppercase">DOCUMENTO VERIFICADO</p>
                    <p className="font-display mt-2 text-3xl text-[#C8DF2D]">
                        {user.document_id ? `${user.document_type ?? 'CC'} ${user.document_id}` : 'PENDIENTE EN CHECKOUT'}
                    </p>
                    <p className="mt-1 text-xs text-[#A6A49B]">Requerido en entrega física 18+</p>
                </div>
            )}

            <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5">
                <p className="text-[11px] font-bold tracking-widest text-[#57564F] uppercase">TOTAL ACUMULADO</p>
                <p className="font-display mt-2 text-4xl text-[#0D0D0C]">{formatCop(user.lifetime_spent_cop, false)}</p>
                <p className="mt-1 text-xs text-[#57564F]">COP en compras confirmadas</p>
            </div>

            <div className="border-2 border-[#0D0D0C] bg-[#C8DF2D] p-5 text-[#0D0D0C]">
                <p className="text-[11px] font-bold tracking-widest uppercase">ÓRDENES REALIZADAS</p>
                <p className="font-display mt-2 text-4xl">{ordersCount}</p>
                <p className="mt-1 text-xs font-semibold">{promotionsEnabled ? 'Con beneficios y regalos activos' : 'Historial de despachos'}</p>
            </div>
        </div>
    );
}
