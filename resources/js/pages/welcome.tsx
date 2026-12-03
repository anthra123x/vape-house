import { HomeBenefitsSplitSection } from '@/components/storefront/HomeBenefitsSplitSection';
import { HomeCatalogShowcase } from '@/components/storefront/HomeCatalogShowcase';
import { HomeCategoriesSection } from '@/components/storefront/HomeCategoriesSection';
import { HomeHeroSection } from '@/components/storefront/HomeHeroSection';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { preloadImageBatch } from '@/lib/imagePreload';
import { useStorefrontSession } from '@/lib/storefrontContext';
import { Head } from '@inertiajs/react';
import { useEffect, useState } from 'react';

interface WelcomeProps {
    featuredDrops: App.Domains.Catalog.DTOs.ProductCardData[];
    categories: App.Domains.Catalog.DTOs.CategoryData[];
    activeCoupons: App.Domains.Promotions.DTOs.CouponData[];
    activeGifts: App.Domains.Promotions.DTOs.GiftRuleData[];
    shippingHighlights: App.Domains.Shipping.DTOs.ShippingQuoteData[];
}

export default function Welcome({ featuredDrops, categories, activeCoupons, activeGifts, shippingHighlights }: WelcomeProps) {
    const { auth, store } = useStorefrontSession();
    const [cartOpen, setCartOpen] = useState(false);

    useEffect(() => {
        return preloadImageBatch(
            [...featuredDrops.map((drop) => drop.imagePath), '/images/collage/about-studio.webp', '/images/collage/urban-hand-vape.webp'],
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
