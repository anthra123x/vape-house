import { HomeDropSpotlight } from '@/components/storefront/HomeDropSpotlight';
import { ProductCollageCard } from '@/components/storefront/ProductCollageCard';
import { BrushLink, InkDivider, InkStrokeBackdrop, LimeHighlight, ScribbleArrow } from '@/components/urban/UrbanPrimitives';
import { localizeCategoryName } from '@/lib/storefrontLabels';
import { Link } from '@inertiajs/react';
import { type TouchEvent, useEffect, useRef, useState } from 'react';

interface HomeCatalogShowcaseProps {
    featuredDrops: App.Domains.Catalog.DTOs.ProductCardData[];
    categories: App.Domains.Catalog.DTOs.CategoryData[];
    onAdded: () => void;
}

const AUTO_SLIDE_MS = 5500;
const MIN_SWIPE_PX = 42;

export function HomeCatalogShowcase({ featuredDrops, categories, onAdded }: HomeCatalogShowcaseProps) {
    const [activeCategory, setActiveCategory] = useState<string>('all');
    const [slideOffset, setSlideOffset] = useState(0);
    const [carouselPaused, setCarouselPaused] = useState(false);
    const [inView, setInView] = useState(false);
    const sectionRef = useRef<HTMLElement | null>(null);
    const touchStartRef = useRef<{ x: number; y: number } | null>(null);

    const showcaseCategories = categories.filter((cat) => featuredDrops.some((drop) => drop.categorySlug === cat.slug));
    const filteredDrops = activeCategory === 'all' ? featuredDrops : featuredDrops.filter((item) => item.categorySlug === activeCategory);
    const safeOffset = filteredDrops.length > 0 ? slideOffset % filteredDrops.length : 0;
    const activeSpotlight = filteredDrops.length > 0 ? filteredDrops[safeOffset] : null;
    // Keep the secondary showcase strip stable while the top spotlight rotates so cards never jump mid-swipe.
    const gridDrops = filteredDrops.length > 1 ? filteredDrops.slice(1) : [];

    useEffect(() => {
        const el = sectionRef.current;
        if (!el || typeof IntersectionObserver === 'undefined') {
            setInView(true);
            return;
        }
        const observer = new IntersectionObserver((entries) => setInView(entries.some((entry) => entry.isIntersecting)), { threshold: 0.05 });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (filteredDrops.length <= 1 || carouselPaused || !inView) return;
        if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const timer = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                setSlideOffset((prev) => (prev + 1) % filteredDrops.length);
            }
        }, AUTO_SLIDE_MS);

        return () => window.clearInterval(timer);
    }, [filteredDrops.length, carouselPaused, inView]);

    const handleSelectCategory = (slug: string) => {
        setActiveCategory(slug);
        setSlideOffset(0);
    };

    const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
        const touch = e.touches[0];
        if (!touch) return;
        touchStartRef.current = { x: touch.clientX, y: touch.clientY };
        setCarouselPaused(true);
    };

    const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
        const start = touchStartRef.current;
        touchStartRef.current = null;
        setCarouselPaused(false);

        if (!start || filteredDrops.length <= 1) return;
        const touch = e.changedTouches[0];
        if (!touch) return;

        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dx) < MIN_SWIPE_PX || Math.abs(dx) <= Math.abs(dy) * 1.15) return;

        setSlideOffset((prev) => (dx < 0 ? (prev + 1) % filteredDrops.length : (prev - 1 + filteredDrops.length) % filteredDrops.length));
    };

    return (
        <section ref={sectionRef} className="overflow-x-clip py-14 sm:py-24">
            <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
                <div className="mb-7 flex flex-col justify-between gap-5 lg:mb-8 lg:flex-row lg:items-end">
                    <div>
                        <p className="text-[11px] font-bold tracking-[0.2em] text-[#57564F] uppercase">
                            CATÁLOGO ACTIVO · ENTREGA INMEDIATA EN COLOMBIA
                        </p>
                        <h2 className="font-display mt-2 text-4xl leading-[0.95] tracking-tight uppercase sm:text-5xl lg:text-6xl">
                            <span className="block">REFERENCIAS QUE</span>
                            <span className="mt-1 block">
                                <LimeHighlight blendMultiply={false}>ESTÁN SONANDO</LimeHighlight>
                            </span>
                        </h2>
                        <div className="mt-3 flex items-center gap-3">
                            <ScribbleArrow className="text-[#0D0D0C]" />
                            <span className="font-hand text-2xl font-bold text-[#3C3B36]">elige sabor y agrega directo</span>
                        </div>
                    </div>

                    <Link
                        href={route('catalog.index')}
                        className="inline-flex min-h-[44px] items-center gap-2 self-start border-b-2 border-[#0D0D0C] pb-1 text-xs font-bold tracking-[0.14em] uppercase hover:text-[#57564F] lg:self-auto"
                    >
                        <span>VER TODO EL CATÁLOGO</span>
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0D0D0C] text-[#C8DF2D]">→</span>
                    </Link>
                </div>

                {showcaseCategories.length > 0 && (
                    <div className="mb-8">
                        <InkDivider tone="soft" />
                        <div className="no-scrollbar flex flex-nowrap items-center gap-2.5 overflow-x-auto py-3.5 sm:flex-wrap">
                            <button
                                type="button"
                                onClick={() => handleSelectCategory('all')}
                                className={`relative isolate inline-flex min-h-[40px] shrink-0 cursor-pointer items-center px-4 py-1.5 text-[11px] font-bold tracking-[0.13em] uppercase transition-transform hover:-translate-y-0.5 ${
                                    activeCategory === 'all' ? 'text-[#C8DF2D]' : 'text-[#111110]'
                                }`}
                            >
                                <InkStrokeBackdrop
                                    tone={activeCategory === 'all' ? 'dark' : 'transparent'}
                                    strokeTone={activeCategory === 'all' ? 'ink' : 'soft'}
                                    variant={0}
                                    strokeWidth={1.6}
                                />
                                <span className="relative z-10">TODAS ({featuredDrops.length})</span>
                            </button>
                            {showcaseCategories.map((cat, idx) => {
                                const count = featuredDrops.filter((drop) => drop.categorySlug === cat.slug).length;
                                const active = activeCategory === cat.slug;

                                return (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => handleSelectCategory(cat.slug)}
                                        className={`relative isolate inline-flex min-h-[40px] shrink-0 cursor-pointer items-center px-4 py-1.5 text-[11px] font-bold tracking-[0.13em] uppercase transition-transform hover:-translate-y-0.5 ${
                                            active ? 'text-[#C8DF2D]' : 'text-[#111110]'
                                        }`}
                                    >
                                        <InkStrokeBackdrop
                                            tone={active ? 'dark' : 'transparent'}
                                            strokeTone={active ? 'ink' : 'soft'}
                                            variant={((idx + 1) % 3) as 0 | 1 | 2}
                                            strokeWidth={1.6}
                                        />
                                        <span className="relative z-10">
                                            {localizeCategoryName(cat.name)} ({count})
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                        <InkDivider tone="soft" />
                    </div>
                )}

                {activeSpotlight && (
                    <div
                        onMouseEnter={() => setCarouselPaused(true)}
                        onMouseLeave={() => setCarouselPaused(false)}
                        onTouchStart={handleTouchStart}
                        onTouchEnd={handleTouchEnd}
                        className="touch-pan-y"
                    >
                        <HomeDropSpotlight key={`${activeCategory}-${activeSpotlight.id}`} product={activeSpotlight} onAdded={onAdded} />

                        {filteredDrops.length > 1 && (
                            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-1.5" role="tablist" aria-label="Selector de productos destacados">
                                    {filteredDrops.map((drop, index) => {
                                        const isCurrent = index === safeOffset;
                                        return (
                                            <button
                                                key={drop.id}
                                                type="button"
                                                role="tab"
                                                aria-selected={isCurrent}
                                                aria-label={`Ver ${drop.name}`}
                                                onClick={() => setSlideOffset(index)}
                                                className="flex min-h-[32px] cursor-pointer items-center px-0.5 py-2 focus:outline-none"
                                            >
                                                <span
                                                    className={`block h-1.5 transition-all duration-300 ${
                                                        isCurrent ? 'w-8 bg-[#0D0D0C]' : 'w-3.5 bg-[#0D0D0C]/25 hover:bg-[#0D0D0C]/55'
                                                    }`}
                                                />
                                            </button>
                                        );
                                    })}
                                </div>
                                <span className="text-[10px] font-bold tracking-[0.16em] text-[#57564F] uppercase sm:hidden">
                                    Desliza para cambiar producto
                                </span>
                            </div>
                        )}
                    </div>
                )}

                {gridDrops.length > 0 && (
                    <div className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 sm:mt-12 sm:grid sm:grid-cols-2 sm:gap-x-7 sm:gap-y-10 sm:overflow-visible sm:pb-0 lg:grid-cols-3">
                        {gridDrops.map((product, index) => (
                            <div
                                key={`${activeCategory}-${product.id}`}
                                className="w-[82vw] max-w-[320px] shrink-0 snap-start sm:w-auto sm:max-w-none"
                            >
                                <ProductCollageCard product={product} revealIndex={index} priority onAdded={onAdded} />
                            </div>
                        ))}
                    </div>
                )}

                <InkDivider className="mt-10 sm:mt-12" />
                <div className="flex flex-col items-start justify-between gap-4 pt-6 sm:flex-row sm:items-center">
                    <p className="text-xs font-medium text-[#3C3B36]">
                        ¿Buscas más referencias, concentraciones de nicotina o filtros por marca? Explora la vitrina completa con precios en COP.
                    </p>
                    <BrushLink href={route('catalog.index')}>EXPLORAR CATÁLOGO COMPLETO</BrushLink>
                </div>
            </div>
        </section>
    );
}
