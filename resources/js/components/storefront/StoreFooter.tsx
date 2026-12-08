import { AcidAsterisk } from '@/components/urban/UrbanPrimitives';
import { StoreConfig } from '@/types';
import { Link } from '@inertiajs/react';
import { MessageCircle } from 'lucide-react';

interface StoreFooterProps {
    store: StoreConfig;
    whatsappUrl: string | null;
    whatsappDisplay: string | null;
    onOpenWhatsapp: () => void;
}

export function StoreFooter({ store, whatsappUrl, whatsappDisplay, onOpenWhatsapp }: StoreFooterProps) {
    return (
        <footer className="urban-grain-dark border-t border-white/10 text-[#EAE8E0]">
            <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
                <div>
                    <div className="font-display flex items-center gap-1 text-3xl uppercase">
                        <span>{store.brandName}</span>
                        <AcidAsterisk className="h-4 w-4" />
                    </div>
                    <p className="font-hand text-lg text-[#C8DF2D]">{store.brandTagline.replace(/vape store/i, 'tienda de vapers')}</p>
                    <p className="mt-3 text-xs leading-relaxed text-[#A6A49B]">
                        Dispositivos 100% originales, sales importadas y envíos asegurados a toda Colombia.
                    </p>
                </div>

                <div>
                    <h4 className="text-[11px] font-bold tracking-[0.18em] text-[#EAE8E0] uppercase">TIENDA</h4>
                    <ul className="mt-3 space-y-2 text-xs text-[#A6A49B]">
                        <li>
                            <Link href={route('catalog.index')} className="hover:text-[#C8DF2D]">
                                Catálogo completo
                            </Link>
                        </li>
                        <li>
                            <Link href={route('catalog.index', { category: 'desechables' })} className="hover:text-[#C8DF2D]">
                                Desechables
                            </Link>
                        </li>
                        <li>
                            <Link href={route('catalog.index', { category: 'pod-systems' })} className="hover:text-[#C8DF2D]">
                                Equipos Pod
                            </Link>
                        </li>
                        <li>
                            <Link href={route('catalog.index', { category: 'sales-eliquids' })} className="hover:text-[#C8DF2D]">
                                Sales y Líquidos
                            </Link>
                        </li>
                    </ul>
                </div>

                <div>
                    <h4 className="text-[11px] font-bold tracking-[0.18em] text-[#EAE8E0] uppercase">LEGAL &amp; CUENTA</h4>
                    <ul className="mt-3 space-y-2 text-xs text-[#A6A49B]">
                        <li>
                            <Link href={route('legal.terms')} className="hover:text-[#C8DF2D]">
                                Términos y Condiciones
                            </Link>
                        </li>
                        <li>
                            <Link href={route('legal.privacy')} className="hover:text-[#C8DF2D]">
                                Política de Privacidad (Ley 1581)
                            </Link>
                        </li>
                        <li>
                            <Link href={route('legal.retract')} className="hover:text-[#C8DF2D]">
                                Derecho de Retracto (Ley 1480)
                            </Link>
                        </li>
                        <li>
                            <Link href={route('dashboard')} className="hover:text-[#C8DF2D]">
                                Mi cuenta 18+
                            </Link>
                        </li>
                    </ul>
                </div>

                <div>
                    <h4 className="text-[11px] font-bold tracking-[0.18em] text-[#EAE8E0] uppercase">CONTACTO &amp; IDENTIDAD</h4>
                    <ul className="mt-3 space-y-2 text-xs text-[#A6A49B]">
                        <li className="text-[#EAE8E0]">{store.legal.businessName}</li>
                        <li>NIT: {store.legal.nit}</li>
                        <li>{store.legal.address}</li>
                        <li>
                            <a href={`mailto:${store.legal.email}`} className="hover:text-[#C8DF2D]">
                                {store.legal.email}
                            </a>
                        </li>
                        <li>
                            {whatsappUrl ? (
                                <a
                                    href={whatsappUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 text-[#C8DF2D] hover:underline"
                                >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    <span>WhatsApp: {whatsappDisplay}</span>
                                </a>
                            ) : (
                                <button
                                    type="button"
                                    onClick={onOpenWhatsapp}
                                    className="inline-flex cursor-pointer items-center gap-1.5 text-[#C8DF2D] hover:underline"
                                >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    <span>WhatsApp · Próximamente</span>
                                </button>
                            )}
                        </li>
                        <li>Precios en COP · IVA {store.ivaRate}% incluido</li>
                    </ul>
                </div>
            </div>

            <div className="border-t border-white/10">
                <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-4 text-[11px] text-[#78756C] sm:flex-row sm:items-center sm:px-6 lg:px-8">
                    <span>
                        ADVERTENCIA 18+: Venta exclusiva para mayores de edad en Colombia (Ley 2354/2024). Contiene nicotina, sustancia adictiva.
                    </span>
                    <span>
                        © {new Date().getFullYear()} {store.brandName} · anthra123x
                    </span>
                </div>
            </div>
        </footer>
    );
}
