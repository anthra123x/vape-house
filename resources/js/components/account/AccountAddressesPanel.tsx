import { BrushButton } from '@/components/urban/UrbanPrimitives';
import { router, useForm } from '@inertiajs/react';
import { MapPin, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface AccountAddressesPanelProps {
    recipientDefault: string;
    phoneDefault: string;
    addresses: App.Domains.Identity.DTOs.UserAddressData[];
    loyaltyTransactions: App.Domains.Promotions.DTOs.LoyaltyTransactionData[];
    promotionsEnabled: boolean;
}

export function AccountAddressesPanel({
    recipientDefault,
    phoneDefault,
    addresses,
    loyaltyTransactions,
    promotionsEnabled,
}: AccountAddressesPanelProps) {
    const [showAddressForm, setShowAddressForm] = useState(false);

    const addressForm = useForm({
        label: 'Casa',
        recipient_name: recipientDefault,
        phone: phoneDefault,
        department: 'Bogotá D.C.',
        city: 'Bogotá',
        address_line: '',
        neighborhood: '',
        notes: '',
        is_default: true,
    });

    const handleSaveAddress = (e: FormEvent) => {
        e.preventDefault();
        addressForm.post(route('addresses.store'), {
            preserveScroll: true,
            onSuccess: () => {
                addressForm.reset('address_line', 'neighborhood', 'notes');
                setShowAddressForm(false);
            },
        });
    };

    return (
        <div className="space-y-6">
            <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
                <div className="flex items-center justify-between">
                    <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                        <MapPin className="h-5 w-5" /> Mis Direcciones
                    </h2>
                    <button
                        type="button"
                        onClick={() => setShowAddressForm((v) => !v)}
                        className="inline-flex cursor-pointer items-center gap-1 bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold text-[#C8DF2D] uppercase"
                    >
                        <Plus className="h-3.5 w-3.5" /> Nueva
                    </button>
                </div>

                {showAddressForm && (
                    <form onSubmit={handleSaveAddress} className="mt-4 space-y-3 border border-[#0D0D0C] bg-[#EAE8E0] p-4 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                            <input
                                type="text"
                                placeholder="Etiqueta (Casa, Oficina)"
                                value={addressForm.data.label}
                                onChange={(e) => addressForm.setData('label', e.target.value)}
                                className="border border-[#0D0D0C] bg-[#F4F2EA] px-2.5 py-1.5"
                                required
                            />
                            <input
                                type="text"
                                placeholder="Celular"
                                value={addressForm.data.phone}
                                onChange={(e) => addressForm.setData('phone', e.target.value)}
                                className="border border-[#0D0D0C] bg-[#F4F2EA] px-2.5 py-1.5"
                                required
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <input
                                type="text"
                                placeholder="Departamento"
                                value={addressForm.data.department}
                                onChange={(e) => addressForm.setData('department', e.target.value)}
                                className="border border-[#0D0D0C] bg-[#F4F2EA] px-2.5 py-1.5"
                                required
                            />
                            <input
                                type="text"
                                placeholder="Ciudad"
                                value={addressForm.data.city}
                                onChange={(e) => addressForm.setData('city', e.target.value)}
                                className="border border-[#0D0D0C] bg-[#F4F2EA] px-2.5 py-1.5"
                                required
                            />
                        </div>
                        <input
                            type="text"
                            placeholder="Dirección completa"
                            value={addressForm.data.address_line}
                            onChange={(e) => addressForm.setData('address_line', e.target.value)}
                            className="w-full border border-[#0D0D0C] bg-[#F4F2EA] px-2.5 py-1.5"
                            required
                        />
                        <BrushButton type="submit" disabled={addressForm.processing} className="w-full py-2">
                            GUARDAR DIRECCIÓN
                        </BrushButton>
                    </form>
                )}

                <div className="mt-4 space-y-2.5">
                    {addresses.map((addr) => (
                        <div key={addr.id} className="flex items-start justify-between gap-2 border border-[#0D0D0C]/25 bg-[#EAE8E0] p-3 text-xs">
                            <div>
                                <p className="font-bold uppercase">
                                    {addr.label} {addr.isDefault && <span className="ml-1 bg-[#C8DF2D] px-1.5 py-0.5 text-[10px]">PRINCIPAL</span>}
                                </p>
                                <p className="mt-0.5 text-[#57564F]">
                                    {addr.addressLine} · {addr.city}, {addr.department}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                {!addr.isDefault && (
                                    <button
                                        type="button"
                                        onClick={() => router.patch(route('addresses.default', addr.id))}
                                        className="cursor-pointer text-[10px] font-bold uppercase underline"
                                    >
                                        Principal
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => router.delete(route('addresses.destroy', addr.id))}
                                    className="cursor-pointer text-[#57564F] hover:text-[#B91C1C]"
                                    aria-label="Eliminar dirección"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {promotionsEnabled && (
                <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-6">
                    <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                        <ShieldCheck className="h-5 w-5" /> Movimientos de Puntos
                    </h2>
                    <div className="mt-4 space-y-2 text-xs">
                        {loyaltyTransactions.length === 0 ? (
                            <p className="text-[#57564F]">Sin movimientos registrados todavía.</p>
                        ) : (
                            loyaltyTransactions.map((tx) => (
                                <div key={tx.id} className="flex items-center justify-between border-b border-[#0D0D0C]/15 pb-2">
                                    <span>{tx.description}</span>
                                    <span className={`font-bold ${tx.pointsDelta >= 0 ? 'text-[#0D0D0C]' : 'text-[#B91C1C]'}`}>
                                        {tx.pointsDelta >= 0 ? `+${tx.pointsDelta}` : tx.pointsDelta} pts
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
