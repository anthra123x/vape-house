import { HomeBenefitsSplitSection } from '@/components/storefront/HomeBenefitsSplitSection';
import { HomeCatalogShowcase } from '@/components/storefront/HomeCatalogShowcase';
import { HomeCategoriesSection } from '@/components/storefront/HomeCategoriesSection';
import { HomeHeroSection } from '@/components/storefront/HomeHeroSection';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { CARD_IMAGE_SIZES, preloadImageBatch, SPOTLIGHT_IMAGE_SIZES, STUDIO_IMAGE_SIZES } from '@/lib/imagePreload';
import { useStorefrontSession } from '@/lib/storefrontContext';
import { Head } from '@inertiajs/react';
import { useEffect, useState } from 'react';

interface WelcomeProps {
    featuredDrops: App.Domains.Catalog.DTOs.ProductCardData[];
    categories: App.Domains.Catalog.DTOs.CategoryData[];
    activeCoupons: App.Domains.Promotions.DTOs.HomeCouponHighlightData[];
    activeGifts: App.Domains.Promotions.DTOs.HomeGiftHighlightData[];
    shippingHighlights: App.Domains.Shipping.DTOs.HomeShippingHighlightData[];
}

export default function Welcome({ featuredDrops, categories, activeCoupons, activeGifts, shippingHighlights }: WelcomeProps) {
    const { auth, store } = useStorefrontSession();
    const [cartOpen, setCartOpen] = useState(false);

    useEffect(() => {
        return preloadImageBatch(
            [
                ...featuredDrops.map((drop, index) => ({
                    src: drop.imagePath,
                    sizes: index === 0 ? SPOTLIGHT_IMAGE_SIZES : CARD_IMAGE_SIZES,
                })),
                { src: '/images/collage/about-studio.webp', sizes: STUDIO_IMAGE_SIZES },
                '/images/collage/urban-hand-vape.webp',
            ],
            { deferIdle: true },
        );
    }, [featuredDrops]);

    return (
        <UrbanStoreLayout cartOpenExternal={cartOpen} onCartOpenChangeExternal={setCartOpen}>
            <Head title="Vape House · Desechables, Pods & Sales" />

            <HomeHeroSection isAuthenticated={Boolean(auth.user)} promotionsEnabled={store.promotionsEnabled} />

            <HomeCategoriesSection categories={categories} shippingHighlights={shippingHighlights} />

            <HomeCatalogShowcase featuredDrops={featuredDrops} categories={categories} onAdded={() => setCartOpen(true)} />

            <HomeBenefitsSplitSection
                isAuthenticated={Boolean(auth.user)}
                promotionsEnabled={store.promotionsEnabled}
                activeCoupons={activeCoupons}
                activeGifts={activeGifts}
            />
        </UrbanStoreLayout>
    );
}
