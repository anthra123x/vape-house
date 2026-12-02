import { CheckoutFormData } from '@/components/checkout/CheckoutAddressSection';
import { formatCop } from '@/lib/money';
import { StoreConfig, User } from '@/types';
import { Link } from '@inertiajs/react';
import { ShieldCheck, Sparkles } from 'lucide-react';

interface PaymentMethodOption {
    value: string;
    label: string;
    enabled: boolean;
}

interface CheckoutPaymentAgeSectionProps {
    paymentMethods: PaymentMethodOption[];
    user: User;
    store: StoreConfig;
    maxRedeemablePoints: number;
    pointsDiscountCop: number;
    data: CheckoutFormData;
    errors: Record<string, string | undefined>;
    onChangeField: <K extends keyof CheckoutFormData>(field: K, value: CheckoutFormData[K]) => void;
}

export function CheckoutPaymentAgeSection({
    paymentMethods,
    user,
    store,
    maxRedeemablePoints,
    pointsDiscountCop,
    data,
    errors,
    onChangeField,
}: CheckoutPaymentAgeSectionProps) {
    return (
        <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
            <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                <ShieldCheck className="h-5 w-5" /> 3. Medio de Pago, Cédula &amp; Edad 18+
            </h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {paymentMethods.map((pm) => {
                    const selected = data.payment_method === pm.value;
                    return (
                        <label
                            key={pm.value}
                            className={`flex items-center gap-2.5 border-2 p-3.5 text-xs font-bold uppercase ${
                                !pm.enabled
                                    ? 'cursor-not-allowed border-[#0D0D0C]/20 bg-[#DFDDD3]/60 text-[#57564F] opacity-65'
                                    : selected
                                      ? 'cursor-pointer border-[#0D0D0C] bg-[#C8DF2D] text-[#0D0D0C]'
                                      : 'cursor-pointer border-[#0D0D0C]/30 bg-[#EAE8E0]'
                            }`}
                        >
                            <input
                                type="radio"
                                name="payment_method"
                                disabled={!pm.enabled}
                                checked={selected}
                                onChange={() => onChangeField('payment_method', pm.value)}
                            />
                            <span>
                                {pm.label}
                                {!pm.enabled && <span className="block text-[10px] font-normal normal-case">Requiere pasarela configurada</span>}
                            </span>
                        </label>
                    );
                })}
            </div>
            {errors.payment_method && <p className="mt-2 text-xs text-[#B91C1C]">{errors.payment_method}</p>}

            {store.promotionsEnabled && user.loyalty_points > 0 && maxRedeemablePoints > 0 && (
                <div className="mt-5 border border-[#0D0D0C] bg-[#DFDDD3] p-4">
                    <div className="flex items-center justify-between text-xs font-bold uppercase">
                        <span className="flex items-center gap-1.5">
                            <Sparkles className="h-4 w-4" />
                            Redimir puntos Club VAPRZ ({user.loyalty_points} disp.)
                        </span>
                        <span>Máx {maxRedeemablePoints} pts</span>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                        <input
                            type="range"
                            min={0}
                            max={maxRedeemablePoints}
                            value={data.points_to_redeem}
                            onChange={(e) => onChangeField('points_to_redeem', Number(e.target.value))}
                            className="flex-1 accent-[#0D0D0C]"
                        />
                        <span className="bg-[#0D0D0C] px-2.5 py-1 text-xs font-bold text-[#C8DF2D]">-{formatCop(pointsDiscountCop, false)}</span>
                    </div>
                </div>
            )}

            <div className="mt-5 grid gap-4 border-t border-[#0D0D0C]/20 pt-5 sm:grid-cols-3">
                <div>
                    <label htmlFor="checkout-doc-type" className="block text-[11px] font-bold uppercase">
                        Tipo documento *
                    </label>
                    <select
                        id="checkout-doc-type"
                        value={data.document_type}
                        onChange={(e) => onChangeField('document_type', e.target.value)}
                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-2 text-sm"
                    >
                        <option value="CC">Cédula (CC)</option>
                        <option value="CE">Extranjería (CE)</option>
                        <option value="PPT">PPT</option>
                        <option value="PAS">Pasaporte</option>
                    </select>
                </div>

                <div className="sm:col-span-2">
                    <label htmlFor="checkout-doc-id" className="block text-[11px] font-bold uppercase">
                        Número de documento (SIC 18+ en entrega) *
                    </label>
                    <input
                        id="checkout-doc-id"
                        type="text"
                        required
                        value={data.document_id}
                        onChange={(e) => onChangeField('document_id', e.target.value)}
                        placeholder="Ej: 1020304050"
                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                    />
                    {errors.document_id && <p className="mt-1 text-xs text-[#B91C1C]">{errors.document_id}</p>}
                </div>
            </div>

            {!user.age_verified_at && (
                <div className="mt-4">
                    <label htmlFor="checkout-birth-date" className="block text-[11px] font-bold uppercase">
                        Fecha de nacimiento (verificación {store.minAge}+ requerida) *
                    </label>
                    <input
                        id="checkout-birth-date"
                        type="date"
                        value={data.birth_date}
                        onChange={(e) => onChangeField('birth_date', e.target.value)}
                        className="mt-1 border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                        required
                    />
                    {errors.birth_date && <p className="mt-1 text-xs text-[#B91C1C]">{errors.birth_date}</p>}
                </div>
            )}

            <label className="mt-5 flex items-start gap-2.5 text-xs">
                <input
                    type="checkbox"
                    checked={data.confirm_age}
                    onChange={(e) => onChangeField('confirm_age', e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#0D0D0C]"
                />
                <span>
                    Declaro ser mayor de {store.minAge} años en Colombia y presentaré mi documento físico original ({data.document_type}) al recibir
                    el pedido.
                </span>
            </label>
            {errors.confirm_age && <p className="mt-1 text-xs text-[#B91C1C]">{errors.confirm_age}</p>}

            <label className="mt-3 flex items-start gap-2.5 text-xs">
                <input
                    type="checkbox"
                    checked={data.accept_legal}
                    onChange={(e) => onChangeField('accept_legal', e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#0D0D0C]"
                />
                <span>
                    Acepto los{' '}
                    <Link href={route('legal.terms')} className="font-bold underline">
                        Términos y Condiciones
                    </Link>
                    , la{' '}
                    <Link href={route('legal.privacy')} className="font-bold underline">
                        Política de Privacidad (Ley 1581)
                    </Link>{' '}
                    y conozco el{' '}
                    <Link href={route('legal.retract')} className="font-bold underline">
                        Derecho de Retracto (Ley 1480)
                    </Link>
                    .
                </span>
            </label>
            {errors.accept_legal && <p className="mt-1 text-xs text-[#B91C1C]">{errors.accept_legal}</p>}
        </div>
    );
}
