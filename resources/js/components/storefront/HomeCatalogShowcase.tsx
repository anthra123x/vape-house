import { HomeDropSpotlight } from '@/components/storefront/HomeDropSpotlight';
import { ProductCollageCard } from '@/components/storefront/ProductCollageCard';
import { RevealOnce } from '@/components/urban/RevealOnce';
import { BrushLink, LimeHighlight, ScribbleArrow } from '@/components/urban/UrbanPrimitives';
import { Link } from '@inertiajs/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';

interface HomeCatalogShowcaseProps {
    featuredDrops: App.Domains.Catalog.DTOs.ProductCardData[];
    categories: App.Domains.Catalog.DTOs.CategoryData[];
    onAdded: () => void;
}

export function HomeCatalogShowcase({ featuredDrops, categories, onAdded }: HomeCatalogShowcaseProps) {
    const [activeCategory, setActiveCategory] = useState<string>('all');
    const [slideOffset, setSlideOffset] = useState(0);

    const showcaseCategories = categories.filter((cat) => featuredDrops.some((drop) => drop.categorySlug === cat.slug));
    const filteredDrops = activeCategory === 'all' ? featuredDrops : featuredDrops.filter((item) => item.categorySlug === activeCategory);
    const safeOffset = filteredDrops.length > 0 ? slideOffset % filteredDrops.length : 0;
    const activeSpotlight = filteredDrops.length > 0 ? filteredDrops[safeOffset] : null;
    const gridDrops = filteredDrops.length > 1 ? filteredDrops.filter((item) => item.id !== activeSpotlight?.id) : [];

    const handleSelectCategory = (slug: string) => {
        setActiveCategory(slug);
        setSlideOffset(0);
    };

    const handlePrev = () => {
        if (filteredDrops.length === 0) return;
        setSlideOffset((prev) => (prev - 1 + filteredDrops.length) % filteredDrops.length);
    };

    const handleNext = () => {
        if (filteredDrops.length === 0) return;
        setSlideOffset((prev) => (prev + 1) % filteredDrops.length);
    };

    return (
        <section className="py-16 sm:py-24">
            <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
                <div className="mb-8 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                    <div>
                        <p className="wall-ink text-[11px] font-bold tracking-[0.2em] text-[#57564F] uppercase">
                            CATÁLOGO ACTIVO · STOCK INMEDIATO EN COLOMBIA
                        </p>
                        <h2 className="font-display wall-ink mt-2 text-4xl leading-[0.95] tracking-tight uppercase sm:text-5xl lg:text-6xl">
                            <span className="block">DROPS QUE</span>
                            <span className="mt-1 block">
                                <LimeHighlight blendMultiply={false}>ESTÁN SONANDO</LimeHighlight>
                            </span>
                        </h2>
                        <div className="wall-ink mt-3 flex items-center gap-3">
                            <ScribbleArrow className="text-[#0D0D0C]" />
                            <span className="font-hand text-2xl font-bold text-[#3C3B36]">elige sabor y agrega directo</span>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                        {filteredDrops.length > 1 && (
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handlePrev}
                                    aria-label="Drop anterior"
                                    className="anim-press inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 border-[#0D0D0C] bg-[#EAE8E0] text-[#0D0D0C] hover:bg-[#0D0D0C] hover:text-[#C8DF2D]"
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={handleNext}
                                    aria-label="Siguiente drop"
                                    className="anim-press inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 border-[#0D0D0C] bg-[#EAE8E0] text-[#0D0D0C] hover:bg-[#0D0D0C] hover:text-[#C8DF2D]"
                                >
                                    <ArrowRight className="h-4 w-4" />
                                </button>
                            </div>
                        )}
                        <Link
                            href={route('catalog.index')}
                            className="inline-flex items-center gap-2 border-b-2 border-[#0D0D0C] pb-1 text-xs font-bold tracking-[0.14em] uppercase hover:text-[#57564F]"
                        >
                            <span>VER TODO EL CATÁLOGO</span>
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0D0D0C] text-[#C8DF2D]">→</span>
                        </Link>
                    </div>
                </div>

                {showcaseCategories.length > 0 && (
                    <div className="mb-8 flex flex-wrap items-center gap-2.5 border-y border-[#0D0D0C]/15 py-3.5">
                        <button
                            type="button"
                            onClick={() => handleSelectCategory('all')}
                            className={`anim-press cursor-pointer px-4 py-1.5 text-[11px] font-bold tracking-[0.13em] uppercase transition-colors ${
                                activeCategory === 'all'
                                    ? 'urban-brush-btn bg-[#0D0D0C] text-[#C8DF2D]'
                                    : 'border border-[#0D0D0C]/30 bg-transparent text-[#111110] hover:border-[#0D0D0C]'
                            }`}
                        >
                            TODAS ({featuredDrops.length})
                        </button>
                        {showcaseCategories.map((cat) => {
                            const count = featuredDrops.filter((drop) => drop.categorySlug === cat.slug).length;
                            const active = activeCategory === cat.slug;

                            return (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => handleSelectCategory(cat.slug)}
                                    className={`anim-press cursor-pointer px-4 py-1.5 text-[11px] font-bold tracking-[0.13em] uppercase transition-colors ${
                                        active
                                            ? 'urban-brush-btn bg-[#0D0D0C] text-[#C8DF2D]'
                                            : 'border border-[#0D0D0C]/30 bg-transparent text-[#111110] hover:border-[#0D0D0C]'
                                    }`}
                                >
                                    {cat.name} ({count})
                                </button>
                            );
                        })}
                    </div>
                )}

                <RevealOnce className="anim-reveal-clip">
                    {activeSpotlight && <HomeDropSpotlight key={activeSpotlight.id} product={activeSpotlight} onAdded={onAdded} />}
                </RevealOnce>

                <RevealOnce className="anim-reveal-clip">
                    {gridDrops.length > 0 && (
                        <div className="mt-10 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
                            {gridDrops.map((product, index) => (
                                <ProductCollageCard
                                    key={product.id}
                                    product={product}
                                    tilt={index % 3 === 0 ? 'left' : index % 3 === 2 ? 'right' : 'none'}
                                    onAdded={onAdded}
                                />
                            ))}
                        </div>
                    )}
                </RevealOnce>

                <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t-2 border-[#0D0D0C] pt-6 sm:flex-row sm:items-center">
                    <p className="text-xs font-medium text-[#3C3B36]">
                        ¿Buscas más referencias, concentraciones de nicotina o filtros por marca? Explora la vitrina completa con precios en COP.
                    </p>
                    <BrushLink href={route('catalog.index')}>EXPLORAR CATÁLOGO COMPLETO</BrushLink>
                </div>
            </div>
        </section>
    );
}
