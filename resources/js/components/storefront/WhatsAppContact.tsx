import { InkDivider, InkStrokeBackdrop, InkTag } from '@/components/urban/UrbanPrimitives';
import { type StoreWhatsappConfig } from '@/types';
import { Mail, MessageCircle, X } from 'lucide-react';
import { useState } from 'react';

export function buildWhatsAppUrl(whatsapp: StoreWhatsappConfig | undefined, customMessage?: string): string | null {
    if (!whatsapp?.enabled || !whatsapp.number) {
        return null;
    }

    const digits = whatsapp.number.replace(/\D+/g, '');
    if (!digits) {
        return null;
    }

    const message = (customMessage ?? whatsapp.defaultMessage ?? '').trim();
    const query = message ? `?text=${encodeURIComponent(message)}` : '';

    return `https://wa.me/${digits}${query}`;
}

export function formatWhatsAppDisplay(whatsapp: StoreWhatsappConfig | undefined): string {
    if (!whatsapp?.enabled || !whatsapp.number) {
        return 'Próximamente';
    }

    return whatsapp.display || `+${whatsapp.number}`;
}

interface WhatsAppFloatingWidgetProps {
    whatsapp: StoreWhatsappConfig;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function WhatsAppFloatingWidget({ whatsapp, open, onOpenChange }: WhatsAppFloatingWidgetProps) {
    const waUrl = buildWhatsAppUrl(whatsapp);

    if (waUrl) {
        return (
            <div className="fixed right-4 bottom-4 z-30 sm:right-6 sm:bottom-6">
                <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Contactar por WhatsApp"
                    className="anim-press relative isolate inline-flex h-11 w-11 items-center justify-center text-xs font-bold tracking-[0.14em] text-[#EAE8E0] uppercase transition-transform hover:-translate-y-0.5 sm:w-auto sm:gap-2.5 sm:px-4 sm:py-2.5"
                >
                    <InkStrokeBackdrop tone="dark" strokeTone="lime" variant={0} />
                    <span className="relative z-10 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#25D366] text-[#0D0D0C]">
                        <MessageCircle className="h-3.5 w-3.5" />
                    </span>
                    <span className="relative z-10 hidden sm:inline">WHATSAPP</span>
                </a>
            </div>
        );
    }

    return (
        <div className="fixed right-4 bottom-4 z-30 flex flex-col items-end gap-2.5 sm:right-6 sm:bottom-6">
            {open && (
                <div role="region" aria-label="Contacto por WhatsApp" className="relative isolate w-[290px] p-4 text-[#0D0D0C]">
                    <InkStrokeBackdrop tone="paper" strokeTone="ink" variant={2} />
                    <div className="relative z-10 flex items-start justify-between gap-2">
                        <div>
                            <InkTag tone="lime">PRÓXIMAMENTE</InkTag>
                            <h3 className="font-display mt-1.5 text-xl tracking-tight uppercase">WHATSAPP VAPRZ</h3>
                        </div>
                        <button
                            type="button"
                            onClick={() => onOpenChange(false)}
                            aria-label="Cerrar aviso de WhatsApp"
                            className="cursor-pointer p-1 text-[#57564F] hover:text-[#0D0D0C]"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>

                    <p className="relative z-10 mt-2 text-xs leading-relaxed text-[#3C3B36]">
                        Estamos habilitando nuestra línea oficial de WhatsApp para asesoría directa en sabores, disponibilidad y seguimiento de
                        envíos.
                    </p>

                    <InkDivider tone="soft" className="relative z-10 mt-3 mb-2.5" />
                    <div className="relative z-10">
                        <a
                            href={`mailto:${whatsapp.contactEmail}`}
                            className="relative isolate inline-flex w-full items-center justify-center gap-2 px-3 py-2 text-[11px] font-bold tracking-[0.12em] text-[#C8DF2D] uppercase transition-transform hover:-translate-y-0.5"
                        >
                            <InkStrokeBackdrop tone="dark" strokeTone="ink" variant={1} />
                            <Mail className="relative z-10 h-3.5 w-3.5" />
                            <span className="relative z-10">{whatsapp.contactEmail}</span>
                        </a>
                    </div>
                </div>
            )}

            <button
                type="button"
                onClick={() => onOpenChange(!open)}
                aria-expanded={open}
                aria-label="Contacto por WhatsApp"
                className="anim-press relative isolate inline-flex h-11 w-11 cursor-pointer items-center justify-center text-xs font-bold tracking-[0.14em] text-[#EAE8E0] uppercase transition-transform hover:-translate-y-0.5 sm:w-auto sm:gap-2.5 sm:px-4 sm:py-2.5"
            >
                <InkStrokeBackdrop tone="dark" strokeTone="lime" variant={0} />
                <span className="relative z-10 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#25D366] text-[#0D0D0C]">
                    <MessageCircle className="h-3.5 w-3.5" />
                </span>
                <span className="relative z-10 hidden sm:inline">WHATSAPP</span>
            </button>
        </div>
    );
}

interface WhatsAppInquiryActionProps {
    whatsapp: StoreWhatsappConfig;
    productName: string;
    variantLabel?: string | null;
    onUnavailableClick?: () => void;
}

export function WhatsAppInquiryAction({ whatsapp, productName, variantLabel, onUnavailableClick }: WhatsAppInquiryActionProps) {
    const [noticeOpen, setNoticeOpen] = useState(false);
    const customText = `Hola VAPRZ, quiero consultar disponibilidad de ${productName}${variantLabel ? ` (${variantLabel})` : ''}.`;
    const waUrl = buildWhatsAppUrl(whatsapp, customText);

    if (waUrl) {
        return (
            <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="anim-press relative isolate mt-3 flex w-full items-center justify-center gap-2 px-4 py-3 text-xs font-bold tracking-[0.14em] text-[#0D0D0C] uppercase transition-transform hover:-translate-y-0.5"
            >
                <InkStrokeBackdrop tone="paper" strokeTone="ink" variant={0} />
                <MessageCircle className="relative z-10 h-4 w-4 text-[#16A34A]" />
                <span className="relative z-10">CONSULTAR ESTE PRODUCTO POR WHATSAPP</span>
            </a>
        );
    }

    return (
        <div className="mt-3">
            <button
                type="button"
                onClick={() => {
                    setNoticeOpen((prev) => !prev);
                    onUnavailableClick?.();
                }}
                className="anim-press relative isolate flex w-full cursor-pointer items-center justify-center gap-2 px-4 py-3 text-xs font-bold tracking-[0.14em] text-[#0D0D0C] uppercase transition-transform hover:-translate-y-0.5"
            >
                <InkStrokeBackdrop tone="paper" strokeTone="ink" variant={0} />
                <MessageCircle className="relative z-10 h-4 w-4 text-[#16A34A]" />
                <span className="relative z-10">CONSULTAR POR WHATSAPP (PRÓXIMAMENTE)</span>
            </button>
            {noticeOpen && (
                <div className="relative isolate mt-2 px-3 py-2 text-xs text-[#3C3B36]">
                    <InkStrokeBackdrop tone="paper" strokeTone="soft" variant={1} strokeWidth={1.4} />
                    <p className="relative z-10">
                        Línea WhatsApp en activación. Mientras tanto escríbenos a{' '}
                        <a href={`mailto:${whatsapp.contactEmail}`} className="font-bold text-[#0D0D0C] underline">
                            {whatsapp.contactEmail}
                        </a>
                        .
                    </p>
                </div>
            )}
        </div>
    );
}
