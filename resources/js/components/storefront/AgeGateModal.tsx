import { UrbanDatePicker } from '@/components/urban/UrbanDatePicker';
import { AcidAsterisk, BrushButton, LimeHighlight, TapeStrip } from '@/components/urban/UrbanPrimitives';
import { ensureCsrfCookie, hasClientCookie, useStorefrontSession } from '@/lib/storefrontContext';
import { router } from '@inertiajs/react';
import { FormEvent, useEffect, useState } from 'react';

export function AgeGateModal() {
    const { ageGateAccepted, ageGateBlocked, publicStorefrontCache, hydratedFromClient, store, errors } = useStorefrontSession();
    const [birthDate, setBirthDate] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [acceptedLocal, setAcceptedLocal] = useState(false);
    const [denied, setDenied] = useState(Boolean(ageGateBlocked));
    const [clientReady, setClientReady] = useState(!publicStorefrontCache);
    const [clientError, setClientError] = useState<string | null>(null);

    useEffect(() => {
        if (!publicStorefrontCache) {
            setClientReady(true);
            return;
        }
        if (hasClientCookie('vaprz_age_hint') && !hydratedFromClient) {
            return;
        }
        setClientReady(true);
    }, [publicStorefrontCache, hydratedFromClient]);

    if (!clientReady || ageGateAccepted || acceptedLocal) {
        return null;
    }

    const handleConfirm = async (e: FormEvent) => {
        e.preventDefault();
        setClientError(null);

        if (!birthDate) {
            setClientError('Ingresa tu fecha de nacimiento para continuar.');
            return;
        }

        setSubmitting(true);
        await ensureCsrfCookie();
        router.post(
            route('age.verify'),
            { birth_date: birthDate },
            {
                preserveScroll: true,
                onSuccess: () => setAcceptedLocal(true),
                onError: (err) => {
                    if (err.birth_date?.toLowerCase().includes('denegado')) {
                        setDenied(true);
                    }
                },
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const serverError = errors?.birth_date;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="age-gate-title"
            className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0D0D0C]/90 p-4 backdrop-blur-xs"
        >
            <div className="anim-modal-in relative w-full max-w-md border-2 border-[#0D0D0C] bg-[#EAE8E0] p-7 text-[#111110] shadow-2xl">
                <TapeStrip className="absolute -top-2 left-8 -rotate-3" />
                <TapeStrip className="absolute -top-2 right-8 rotate-3" />

                <div className="mb-3 flex items-center justify-between">
                    <span className="inline-block bg-[#0D0D0C] px-2.5 py-1 text-[11px] font-bold tracking-[0.15em] text-[#C8DF2D] uppercase">
                        VERIFICACIÓN {store.minAge}+ · SIC COLOMBIA
                    </span>
                    <AcidAsterisk className="h-7 w-7" />
                </div>

                <h2 id="age-gate-title" className="font-display text-4xl leading-[0.95] tracking-tight uppercase sm:text-5xl">
                    SOLO PARA <LimeHighlight>MAYORES</LimeHighlight> DE {store.minAge} AÑOS
                </h2>

                <p className="mt-4 text-sm leading-relaxed text-[#43423C]">
                    Producto nocivo para la salud que contiene nicotina, sustancia adictiva (Ley 2354 de 2024). Verifica tu fecha de nacimiento para
                    ingresar; al recibir el pedido el repartidor validará tu cédula física.
                </p>

                {denied || ageGateBlocked ? (
                    <div className="mt-5 border-2 border-[#0D0D0C] bg-[#DFDDD3] p-4 text-xs font-semibold text-[#111110]">
                        Acceso restringido. La comercialización de sistemas electrónicos de vapeo y nicotina está prohibida para menores de{' '}
                        {store.minAge} años en Colombia (SIC Res. 106801 de 2025).
                    </div>
                ) : (
                    <form onSubmit={handleConfirm} className="mt-5 space-y-4">
                        <div>
                            <label htmlFor="age-gate-birth-date" className="block text-[11px] font-bold tracking-wider uppercase">
                                Fecha de nacimiento (18+ obligatorio)
                            </label>
                            <UrbanDatePicker id="age-gate-birth-date" value={birthDate} onChange={setBirthDate} required className="mt-1.5" />
                            {(clientError || serverError) && (
                                <p className="mt-1.5 text-xs font-semibold text-[#B91C1C]">{clientError || serverError}</p>
                            )}
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                            <BrushButton type="submit" disabled={submitting} className="w-full sm:w-auto">
                                {submitting ? 'VERIFICANDO...' : `VERIFICAR EDAD (${store.minAge}+)`}
                            </BrushButton>
                            <button
                                type="button"
                                onClick={() => setDenied(true)}
                                className="cursor-pointer px-3 py-2 text-xs font-semibold tracking-wider text-[#57564F] uppercase underline underline-offset-4 hover:text-[#111110]"
                            >
                                Soy menor
                            </button>
                        </div>
                    </form>
                )}

                <p className="font-hand mt-5 text-lg text-[#57564F]">{store.brandName} · venta exclusiva para adultos en Colombia.</p>
            </div>
        </div>
    );
}
