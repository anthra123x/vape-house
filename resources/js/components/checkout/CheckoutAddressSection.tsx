import { MapPin } from 'lucide-react';

export type CheckoutFormData = {
    idempotency_key: string;
    shipping_rate_id: number;
    payment_method: string;
    recipient_name: string;
    phone: string;
    document_type: string;
    document_id: string;
    department: string;
    city: string;
    address_line: string;
    neighborhood: string;
    notes: string;
    birth_date: string;
    points_to_redeem: number;
    save_address: boolean;
    address_label: string;
    confirm_age: boolean;
    accept_legal: boolean;
};

const DEPARTMENTS_CO = [
    'Bogotá D.C.',
    'Antioquia',
    'Valle del Cauca',
    'Atlántico',
    'Santander',
    'Cundinamarca',
    'Risaralda',
    'Bolívar',
    'Otro Departamento',
];

interface CheckoutAddressSectionProps {
    addresses: App.Domains.Identity.DTOs.UserAddressData[];
    selectedAddressId: number | 'new';
    data: CheckoutFormData;
    errors: Record<string, string | undefined>;
    onSelectAddress: (addr: App.Domains.Identity.DTOs.UserAddressData) => void;
    onSelectNewAddress: () => void;
    onChangeField: <K extends keyof CheckoutFormData>(field: K, value: CheckoutFormData[K]) => void;
}

export function CheckoutAddressSection({
    addresses,
    selectedAddressId,
    data,
    errors,
    onSelectAddress,
    onSelectNewAddress,
    onChangeField,
}: CheckoutAddressSectionProps) {
    return (
        <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
            <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                <MapPin className="h-5 w-5" /> 1. Dirección de Envío
            </h2>

            {addresses.length > 0 && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {addresses.map((addr) => (
                        <button
                            key={addr.id}
                            type="button"
                            onClick={() => onSelectAddress(addr)}
                            className={`cursor-pointer border-2 p-3 text-left text-xs transition-colors ${
                                selectedAddressId === addr.id
                                    ? 'border-[#0D0D0C] bg-[#0D0D0C] text-[#EAE8E0]'
                                    : 'border-[#0D0D0C]/30 bg-[#EAE8E0] hover:border-[#0D0D0C]'
                            }`}
                        >
                            <p className="font-bold text-[#C8DF2D] uppercase">{addr.label}</p>
                            <p className="mt-1 font-semibold">{addr.recipientName}</p>
                            <p className="opacity-80">
                                {addr.addressLine} · {addr.city}
                            </p>
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={onSelectNewAddress}
                        className={`cursor-pointer border-2 border-dashed p-3 text-left text-xs font-bold uppercase ${
                            selectedAddressId === 'new'
                                ? 'border-[#0D0D0C] bg-[#C8DF2D] text-[#0D0D0C]'
                                : 'border-[#0D0D0C]/40 hover:border-[#0D0D0C]'
                        }`}
                    >
                        + Usar nueva dirección
                    </button>
                </div>
            )}

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                    <label className="block text-[11px] font-bold uppercase">Nombre quien recibe</label>
                    <input
                        type="text"
                        value={data.recipient_name}
                        onChange={(e) => onChangeField('recipient_name', e.target.value)}
                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                        required
                    />
                    {errors.recipient_name && <p className="mt-1 text-xs text-[#B91C1C]">{errors.recipient_name}</p>}
                </div>
                <div>
                    <label className="block text-[11px] font-bold uppercase">Celular / WhatsApp</label>
                    <input
                        type="text"
                        value={data.phone}
                        onChange={(e) => onChangeField('phone', e.target.value)}
                        placeholder="300 123 4567"
                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                        required
                    />
                    {errors.phone && <p className="mt-1 text-xs text-[#B91C1C]">{errors.phone}</p>}
                </div>
                <div>
                    <label className="block text-[11px] font-bold uppercase">Departamento</label>
                    <select
                        value={data.department}
                        onChange={(e) => onChangeField('department', e.target.value)}
                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                    >
                        {DEPARTMENTS_CO.map((d) => (
                            <option key={d} value={d}>
                                {d}
                            </option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="block text-[11px] font-bold uppercase">Ciudad / Municipio</label>
                    <input
                        type="text"
                        value={data.city}
                        onChange={(e) => onChangeField('city', e.target.value)}
                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                        required
                    />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold uppercase">Dirección exacta</label>
                    <input
                        type="text"
                        value={data.address_line}
                        onChange={(e) => onChangeField('address_line', e.target.value)}
                        placeholder="Calle / Carrera # XX - XX Apto / Casa"
                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                        required
                    />
                    {errors.address_line && <p className="mt-1 text-xs text-[#B91C1C]">{errors.address_line}</p>}
                </div>
                <div>
                    <label className="block text-[11px] font-bold uppercase">Barrio (opcional)</label>
                    <input
                        type="text"
                        value={data.neighborhood}
                        onChange={(e) => onChangeField('neighborhood', e.target.value)}
                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                    />
                </div>
                <div>
                    <label className="block text-[11px] font-bold uppercase">Notas de entrega</label>
                    <input
                        type="text"
                        value={data.notes}
                        onChange={(e) => onChangeField('notes', e.target.value)}
                        placeholder="Portería, timbre, horario..."
                        className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                    />
                </div>
            </div>
        </div>
    );
}
