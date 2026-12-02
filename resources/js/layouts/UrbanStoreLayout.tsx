import { AgeGateModal } from '@/components/storefront/AgeGateModal';
import { CartDrawer } from '@/components/storefront/CartDrawer';
import { buildWhatsAppUrl, formatWhatsAppDisplay, WhatsAppFloatingWidget } from '@/components/storefront/WhatsAppContact';
import { AcidAsterisk, BrushButton } from '@/components/urban/UrbanPrimitives';
import { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { Menu, MessageCircle, X } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

interface UrbanStoreLayoutProps {
    children: ReactNode;
    cartOpenExternal?: boolean;
    onCartOpenChangeExternal?: (open: boolean) => void;
}

export function UrbanStoreLayout({ children, cartOpenExternal, onCartOpenChangeExternal }: UrbanStoreLayoutProps) {
    const { store, auth, cart, flash } = usePage<SharedData>().props;
    const currentUrl = usePage().url;
    const [internalCartOpen, setInternalCartOpen] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [whatsappOpen, setWhatsappOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    const whatsappUrl = buildWhatsAppUrl(store.whatsapp);
    const whatsappDisplay = formatWhatsAppDisplay(store.whatsapp);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 18);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const cartOpen = cartOpenExternal ?? internalCartOpen;
    const setCartOpen = onCartOpenChangeExternal ?? setInternalCartOpen;

    const navItems = [
        { label: 'Catálogo', href: route('catalog.index'), active: currentUrl === '/catalogo' },
        {
            label: 'Desechables',
            href: route('catalog.index', { category: 'desechables' }),
            active: currentUrl.includes('category=desechables'),
        },
        {
            label: 'Pods',
            href: route('catalog.index', { category: 'pod-systems' }),
            active: currentUrl.includes('category=pod-systems'),
        },
        {
            label: 'Sales',
            href: route('catalog.index', { category: 'sales-eliquids' }),
            active: currentUrl.includes('category=sales-eliquids'),
        },
        {
            label: 'Beneficios',
            href: `${route('home')}#beneficios`,
            active: false,
        },
    ];

    return (
        <div className="flex min-h-screen flex-col bg-[#EAE8E0] text-[#111110]">
            <AgeGateModal />
            <CartDrawer open={cartOpen} onOpenChange={setCartOpen} />

            {/* Editorial Top Navbar */}
            <header
                className={`sticky top-0 z-40 transition-colors duration-200 ${
                    scrolled ? 'border-b border-[#0D0D0C]/10 bg-[#EAE8E0]/95 backdrop-blur-sm' : 'bg-[#EAE8E0]'
                }`}
            >
                <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
                    <Link href={route('home')} className="group flex flex-col leading-none">
                        <span className="font-display inline-flex items-start gap-0.5 text-[1.85rem] tracking-tight text-[#0D0D0C] uppercase">
                            <span>{store.brandName}</span>
                            <AcidAsterisk className="-mt-0.5 h-3.5 w-3.5 transition-transform duration-200 group-hover:rotate-45" />
                        </span>
                        <span className="font-hand -mt-1.5 -rotate-2 text-[17px] font-bold text-[#3C3B36]">vape store · col</span>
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

                    <div className="flex items-center gap-5">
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
                                    <span className="bg-[#C8DF2D] px-1.5 py-0.5 text-[10px] font-bold text-[#0D0D0C]">
                                        {auth.user.loyalty_points} PTS
                                    </span>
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

                        <BrushButton type="button" onClick={() => setCartOpen(true)} className="px-5 py-2.5 text-[11px]">
                            <span>BOLSA ({cart.itemsCount})</span>
                        </BrushButton>

                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen((v) => !v)}
                            className="inline-flex cursor-pointer p-1.5 text-[#0D0D0C] md:hidden"
                            aria-label="Abrir menú"
                        >
                            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                        </button>
                    </div>
                </div>

                {mobileMenuOpen && (
                    <div className="border-t border-[#0D0D0C]/20 bg-[#DFDDD3] px-4 py-4 md:hidden">
                        <div className="flex flex-col gap-3 text-xs font-bold tracking-widest uppercase">
                            <Link href={route('catalog.index')} onClick={() => setMobileMenuOpen(false)}>
                                CATÁLOGO COMPLETO
                            </Link>
                            <Link href={route('catalog.index', { category: 'desechables' })} onClick={() => setMobileMenuOpen(false)}>
                                DESECHABLES
                            </Link>
                            <Link href={route('catalog.index', { category: 'pod-systems' })} onClick={() => setMobileMenuOpen(false)}>
                                POD SYSTEMS
                            </Link>
                            <Link href={route('catalog.index', { category: 'sales-eliquids' })} onClick={() => setMobileMenuOpen(false)}>
                                SALES & E-LIQUIDS
                            </Link>
                            {auth.user ? (
                                <>
                                    <Link href={route('dashboard')} onClick={() => setMobileMenuOpen(false)}>
                                        MI CUENTA ({auth.user.loyalty_points} PTS)
                                    </Link>
                                    {auth.user.isAdmin && (
                                        <Link href={route('admin.index')} onClick={() => setMobileMenuOpen(false)}>
                                            PANEL ADMIN
                                        </Link>
                                    )}
                                </>
                            ) : (
                                <Link href={route('login')} onClick={() => setMobileMenuOpen(false)}>
                                    INICIAR SESIÓN / REGISTRARSE
                                </Link>
                            )}
                            {whatsappUrl ? (
                                <a
                                    href={whatsappUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setMobileMenuOpen(false)}
                                    className="inline-flex items-center gap-2 text-[#0D0D0C]"
                                >
                                    <MessageCircle className="h-3.5 w-3.5 text-[#16A34A]" />
                                    <span>WHATSAPP DIRECTO</span>
                                </a>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMobileMenuOpen(false);
                                        setWhatsappOpen(true);
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-2 text-left text-[#0D0D0C]"
                                >
                                    <MessageCircle className="h-3.5 w-3.5 text-[#16A34A]" />
                                    <span>WHATSAPP (PRÓXIMAMENTE)</span>
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </header>

            {/* Flash banner */}
            {(flash?.success || flash?.error) && (
                <div className="mx-auto mt-3 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                    {flash.success && (
                        <div className="border-2 border-[#0D0D0C] bg-[#C8DF2D] px-4 py-2.5 text-xs font-bold tracking-wide text-[#0D0D0C] uppercase">
                            {flash.success}
                        </div>
                    )}
                    {flash.error && (
                        <div className="border-2 border-[#0D0D0C] bg-[#0D0D0C] px-4 py-2.5 text-xs font-bold tracking-wide text-[#FCA5A5] uppercase">
                            {flash.error}
                        </div>
                    )}
                </div>
            )}

            <main className="flex-1">{children}</main>

            {/* Dark Matte Footer matching reference */}
            <footer className="urban-grain-dark border-t border-white/10 text-[#EAE8E0]">
                <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
                    <div>
                        <div className="font-display flex items-center gap-1 text-3xl uppercase">
                            <span>{store.brandName}</span>
                            <AcidAsterisk className="h-4 w-4" />
                        </div>
                        <p className="font-hand text-lg text-[#C8DF2D]">{store.brandTagline}</p>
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
                                    Pod Systems
                                </Link>
                            </li>
                            <li>
                                <Link href={route('catalog.index', { category: 'sales-eliquids' })} className="hover:text-[#C8DF2D]">
                                    Sales & E-Liquids
                                </Link>
                            </li>
                        </ul>
                    </div>

                    <div>
                        <h4 className="text-[11px] font-bold tracking-[0.18em] text-[#EAE8E0] uppercase">CLUB & BENEFICIOS</h4>
                        <ul className="mt-3 space-y-2 text-xs text-[#A6A49B]">
                            <li>
                                <Link href={route('register')} className="hover:text-[#C8DF2D]">
                                    Crear cuenta 18+
                                </Link>
                            </li>
                            <li>
                                <Link href={route('dashboard')} className="hover:text-[#C8DF2D]">
                                    Mis puntos y cupones
                                </Link>
                            </li>
                            <li>
                                <Link href={route('checkout.index')} className="hover:text-[#C8DF2D]">
                                    Regalos por compra
                                </Link>
                            </li>
                        </ul>
                    </div>

                    <div>
                        <h4 className="text-[11px] font-bold tracking-[0.18em] text-[#EAE8E0] uppercase">CONTACTO</h4>
                        <ul className="mt-3 space-y-2 text-xs text-[#A6A49B]">
                            <li>
                                <a href={`mailto:${store.whatsapp.contactEmail}`} className="hover:text-[#C8DF2D]">
                                    {store.whatsapp.contactEmail}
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
                                        onClick={() => setWhatsappOpen(true)}
                                        className="inline-flex cursor-pointer items-center gap-1.5 text-[#C8DF2D] hover:underline"
                                    >
                                        <MessageCircle className="h-3.5 w-3.5" />
                                        <span>WhatsApp · Próximamente</span>
                                    </button>
                                )}
                            </li>
                            <li>Bogotá D.C., Chapinero · Envíos Colombia</li>
                            <li>Precios en Pesos Colombianos (COP)</li>
                        </ul>
                    </div>
                </div>

                <div className="border-t border-white/10">
                    <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-4 text-[11px] text-[#78756C] sm:flex-row sm:items-center sm:px-6 lg:px-8">
                        <span>ADVERTENCIA 18+: Venta exclusiva para mayores de edad en Colombia. Algunos productos contienen nicotina.</span>
                        <span>
                            © {new Date().getFullYear()} {store.brandName} · anthra123x
                        </span>
                    </div>
                </div>
            </footer>

            <WhatsAppFloatingWidget whatsapp={store.whatsapp} open={whatsappOpen} onOpenChange={setWhatsappOpen} />
        </div>
    );
}
