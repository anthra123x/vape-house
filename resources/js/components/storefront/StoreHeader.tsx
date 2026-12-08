import { AcidAsterisk, VapeCartIcon } from '@/components/urban/UrbanPrimitives';
import { useStorefrontSession } from '@/lib/storefrontContext';
import { Link, usePage } from '@inertiajs/react';
import { Menu, MessageCircle, X } from 'lucide-react';
import { useState } from 'react';

interface StoreHeaderProps {
    scrolled: boolean;
    itemsCount: number;
    whatsappUrl: string | null;
    onOpenCart: () => void;
    onOpenWhatsapp: () => void;
}

export function StoreHeader({ scrolled, itemsCount, whatsappUrl, onOpenCart, onOpenWhatsapp }: StoreHeaderProps) {
    const { store, auth } = useStorefrontSession();
    const currentUrl = usePage().url;
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const navItems = [
        { label: 'Catálogo', href: route('catalog.index'), active: currentUrl === '/catalogo' },
        { label: 'Desechables', href: route('catalog.index', { category: 'desechables' }), active: currentUrl.includes('category=desechables') },
        { label: 'Equipos Pod', href: route('catalog.index', { category: 'pod-systems' }), active: currentUrl.includes('category=pod-systems') },
        { label: 'Sales', href: route('catalog.index', { category: 'sales-eliquids' }), active: currentUrl.includes('category=sales-eliquids') },
        ...(store.promotionsEnabled ? [{ label: 'Beneficios', href: `${route('home')}#beneficios`, active: false }] : []),
    ];

    return (
        <header
            className={`sticky top-0 z-40 transition-colors duration-200 ${
                scrolled ? 'border-b border-[#0D0D0C]/12 bg-[#E6E3DA]/97' : 'bg-transparent'
            }`}
        >
            <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
                <Link href={route('home')} className="group flex flex-col leading-none">
                    <span className="font-display inline-flex items-start gap-0.5 text-[1.85rem] tracking-tight text-[#0D0D0C] uppercase">
                        <span>{store.brandName}</span>
                        <AcidAsterisk className="-mt-0.5 h-3.5 w-3.5 transition-transform duration-200 group-hover:rotate-45" />
                    </span>
                    <span className="font-hand -mt-1.5 -rotate-2 text-[17px] font-bold text-[#3C3B36]">tienda de vapers · col</span>
                </Link>

                <nav className="hidden items-center gap-7 text-[11px] font-semibold tracking-[0.13em] text-[#1D1D1A] uppercase md:flex lg:gap-9">
                    {navItems.map((item) => (
                        <Link
                            key={item.label}
                            href={item.href}
                            className={`relative py-1 transition-colors hover:text-[#0D0D0C] ${
                                item.active
                                    ? 'font-bold text-[#0D0D0C] underline decoration-[#C8DF2D] decoration-[3px] underline-offset-[7px]'
                                    : 'text-[#3C3B36]'
                            }`}
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>

                <div className="flex items-center gap-1.5 sm:gap-4">
                    {auth.user ? (
                        <div className="hidden items-center gap-4 text-[11px] font-bold tracking-[0.12em] uppercase sm:flex">
                            {auth.user.isAdmin && (
                                <Link
                                    href={route('admin.index')}
                                    className="text-[#3C3B36] underline decoration-[#C8DF2D] decoration-2 underline-offset-4 hover:text-[#0D0D0C]"
                                >
                                    Admin
                                </Link>
                            )}
                            <Link href={route('dashboard')} className="inline-flex items-center gap-2 text-[#111110] hover:opacity-75">
                                <span>Mi cuenta</span>
                                {store.promotionsEnabled && (
                                    <span className="bg-[#C8DF2D] px-1.5 py-0.5 text-[10px] font-bold text-[#0D0D0C]">
                                        {auth.user.loyalty_points} PTS
                                    </span>
                                )}
                            </Link>
                        </div>
                    ) : (
                        <Link
                            href={route('login')}
                            className="hidden text-[11px] font-bold tracking-[0.13em] text-[#3C3B36] uppercase underline-offset-6 hover:text-[#0D0D0C] hover:underline sm:inline-block"
                        >
                            Entrar
                        </Link>
                    )}

                    <button
                        type="button"
                        onClick={onOpenCart}
                        aria-label={`Abrir carrito de vapers (${itemsCount} productos)`}
                        className="relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[#0D0D0C] transition-colors hover:bg-[#0D0D0C]/8"
                    >
                        <VapeCartIcon className="h-6 w-6" />
                        <span className="absolute top-0.5 right-0.5 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full border border-[#0D0D0C] bg-[#C8DF2D] px-1 text-[10px] leading-none font-extrabold text-[#0D0D0C]">
                            {itemsCount}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen((v) => !v)}
                        className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[#0D0D0C] transition-colors hover:bg-[#0D0D0C]/8 md:hidden"
                        aria-label="Abrir menú"
                    >
                        {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </button>
                </div>
            </div>

            {mobileMenuOpen && (
                <div className="border-t border-[#0D0D0C]/20 bg-[#DFDDD3] px-4 py-3 md:hidden">
                    <div className="flex flex-col divide-y divide-[#0D0D0C]/10 text-xs font-bold tracking-widest uppercase">
                        <Link href={route('catalog.index')} onClick={() => setMobileMenuOpen(false)} className="flex min-h-[44px] items-center">
                            CATÁLOGO COMPLETO
                        </Link>
                        <Link
                            href={route('catalog.index', { category: 'desechables' })}
                            onClick={() => setMobileMenuOpen(false)}
                            className="flex min-h-[44px] items-center"
                        >
                            DESECHABLES
                        </Link>
                        <Link
                            href={route('catalog.index', { category: 'pod-systems' })}
                            onClick={() => setMobileMenuOpen(false)}
                            className="flex min-h-[44px] items-center"
                        >
                            EQUIPOS POD
                        </Link>
                        <Link
                            href={route('catalog.index', { category: 'sales-eliquids' })}
                            onClick={() => setMobileMenuOpen(false)}
                            className="flex min-h-[44px] items-center"
                        >
                            SALES Y LÍQUIDOS
                        </Link>
                        {auth.user ? (
                            <>
                                <Link href={route('dashboard')} onClick={() => setMobileMenuOpen(false)} className="flex min-h-[44px] items-center">
                                    MI CUENTA{store.promotionsEnabled ? ` (${auth.user.loyalty_points} PTS)` : ''}
                                </Link>
                                {auth.user.isAdmin && (
                                    <Link
                                        href={route('admin.index')}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="flex min-h-[44px] items-center"
                                    >
                                        PANEL ADMIN
                                    </Link>
                                )}
                            </>
                        ) : (
                            <Link href={route('login')} onClick={() => setMobileMenuOpen(false)} className="flex min-h-[44px] items-center">
                                INICIAR SESIÓN / REGISTRARSE
                            </Link>
                        )}
                        {whatsappUrl ? (
                            <a
                                href={whatsappUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex min-h-[44px] items-center gap-2 text-[#0D0D0C]"
                            >
                                <MessageCircle className="h-4 w-4 text-[#16A34A]" />
                                <span>WHATSAPP DIRECTO</span>
                            </a>
                        ) : (
                            <button
                                type="button"
                                onClick={() => {
                                    setMobileMenuOpen(false);
                                    onOpenWhatsapp();
                                }}
                                className="flex min-h-[44px] cursor-pointer items-center gap-2 text-left text-[#0D0D0C]"
                            >
                                <MessageCircle className="h-4 w-4 text-[#16A34A]" />
                                <span>WHATSAPP (PRÓXIMAMENTE)</span>
                            </button>
                        )}
                    </div>
                </div>
            )}
        </header>
    );
}
