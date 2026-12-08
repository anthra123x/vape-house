import { AgeGateModal } from '@/components/storefront/AgeGateModal';
import { CartDrawer } from '@/components/storefront/CartDrawer';
import { StoreFooter } from '@/components/storefront/StoreFooter';
import { StoreHeader } from '@/components/storefront/StoreHeader';
import { buildWhatsAppUrl, formatWhatsAppDisplay, WhatsAppFloatingWidget } from '@/components/storefront/WhatsAppContact';
import { useStorefrontSession } from '@/lib/storefrontContext';
import { type ReactNode, useEffect, useState } from 'react';

interface UrbanStoreLayoutProps {
    children: ReactNode;
    cartOpenExternal?: boolean;
    onCartOpenChangeExternal?: (open: boolean) => void;
}

export function UrbanStoreLayout({ children, cartOpenExternal, onCartOpenChangeExternal }: UrbanStoreLayoutProps) {
    const { store, cart, flash } = useStorefrontSession();
    const [internalCartOpen, setInternalCartOpen] = useState(false);
    const [whatsappOpen, setWhatsappOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    const whatsappUrl = buildWhatsAppUrl(store.whatsapp);
    const whatsappDisplay = formatWhatsAppDisplay(store.whatsapp);

    useEffect(() => {
        const onScroll = () => {
            const next = window.scrollY > 18;
            setScrolled((prev) => (prev === next ? prev : next));
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const cartOpen = cartOpenExternal ?? internalCartOpen;
    const setCartOpen = onCartOpenChangeExternal ?? setInternalCartOpen;

    return (
        <div className="flex min-h-screen flex-col bg-transparent text-[#111110]">
            <AgeGateModal />
            <CartDrawer open={cartOpen} onOpenChange={setCartOpen} />

            <StoreHeader
                scrolled={scrolled}
                itemsCount={cart.itemsCount}
                whatsappUrl={whatsappUrl}
                onOpenCart={() => setCartOpen(true)}
                onOpenWhatsapp={() => setWhatsappOpen(true)}
            />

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

            <StoreFooter store={store} whatsappUrl={whatsappUrl} whatsappDisplay={whatsappDisplay} onOpenWhatsapp={() => setWhatsappOpen(true)} />

            <WhatsAppFloatingWidget whatsapp={store.whatsapp} open={whatsappOpen} onOpenChange={setWhatsappOpen} />
        </div>
    );
}
