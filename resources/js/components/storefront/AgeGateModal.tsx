import { AcidAsterisk, BrushButton, LimeHighlight, TapeStrip } from '@/components/urban/UrbanPrimitives';
import { SharedData } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';

export function AgeGateModal() {
    const { ageGateAccepted, store } = usePage<SharedData>().props;
    const [submitting, setSubmitting] = useState(false);
    const [acceptedLocal, setAcceptedLocal] = useState(false);
    const [denied, setDenied] = useState(false);

    if (ageGateAccepted || acceptedLocal) {
        return null;
    }

    const handleConfirm = () => {
        setSubmitting(true);
        router.post(
            route('age.verify'),
            {},
            {
                preserveScroll: true,
                onSuccess: () => setAcceptedLocal(true),
                onFinish: () => setSubmitting(false),
            },
        );
    };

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
                        VERIFICACIÓN {store.minAge}+ · COLOMBIA
                    </span>
                    <AcidAsterisk className="h-7 w-7" />
                </div>

                <h2 id="age-gate-title" className="font-display text-4xl leading-[0.95] tracking-tight uppercase sm:text-5xl">
                    SOLO PARA <LimeHighlight>MAYORES</LimeHighlight> DE {store.minAge} AÑOS
                </h2>

                <p className="mt-4 text-sm leading-relaxed text-[#43423C]">
                    Este catálogo incluye vaporizadores, pods y sales que pueden contener nicotina. Al entrar confirmas tener edad legal en Colombia
                    para adquirir estos productos.
                </p>

                {denied ? (
                    <div className="mt-5 border border-[#0D0D0C] bg-[#DFDDD3] p-4 text-xs font-medium text-[#111110]">
                        Acceso restringido. La venta de dispositivos de vapeo y nicotina está prohibida para menores de {store.minAge} años.
                    </div>
                ) : (
                    <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <BrushButton type="button" onClick={handleConfirm} disabled={submitting} className="w-full sm:w-auto">
                            {submitting ? 'VERIFICANDO...' : `SOY MAYOR DE ${store.minAge} AÑOS`}
                        </BrushButton>
                        <button
                            type="button"
                            onClick={() => setDenied(true)}
                            className="cursor-pointer px-3 py-2 text-xs font-semibold tracking-wider text-[#57564F] uppercase underline underline-offset-4 hover:text-[#111110]"
                        >
                            Soy menor
                        </button>
                    </div>
                )}

                <p className="font-hand mt-5 text-lg text-[#57564F]">{store.brandName} · producto con nicotina, sustancia adictiva.</p>
            </div>
        </div>
    );
}
