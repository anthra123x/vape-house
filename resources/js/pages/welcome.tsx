import { HeroStatueVape } from '@/components/storefront/HeroStatueVape';
import { HomeDropSpotlight } from '@/components/storefront/HomeDropSpotlight';
import { ProductCollageCard } from '@/components/storefront/ProductCollageCard';
import { RevealOnce } from '@/components/urban/RevealOnce';
import { AcidAsterisk, BrushLink, HandUnderline, LimeHighlight, ScribbleArrow, TapeStrip, TornEdgeDivider } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { formatCop } from '@/lib/money';
import { SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Cpu, Droplets, Flame, Gift, Sparkles, Tag, Truck, Wrench } from 'lucide-react';
import { useState } from 'react';

interface WelcomeProps {
    featuredDrops: App.Domains.Catalog.DTOs.ProductCardData[];
    categories: App.Domains.Catalog.DTOs.CategoryData[];
    activeCoupons: App.Domains.Promotions.DTOs.CouponData[];
    activeGifts: App.Domains.Promotions.DTOs.GiftRuleData[];
    shippingHighlights: App.Domains.Shipping.DTOs.ShippingQuoteData[];
}

const categoryIcon = (iconKey: string | null) => {
    switch (iconKey) {
        case 'flame':
            return <Flame className="h-7 w-7 text-[#C8DF2D]" strokeWidth={1.6} />;
        case 'cpu':
            return <Cpu className="h-7 w-7 text-[#C8DF2D]" strokeWidth={1.6} />;
        case 'droplets':
            return <Droplets className="h-7 w-7 text-[#C8DF2D]" strokeWidth={1.6} />;
        default:
            return <Wrench className="h-7 w-7 text-[#C8DF2D]" strokeWidth={1.6} />;
    }
};

export default function Welcome({ featuredDrops, categories, activeCoupons, activeGifts, shippingHighlights }: WelcomeProps) {
    const { auth } = usePage<SharedData>().props;
    const [cartOpen, setCartOpen] = useState(false);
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
        <UrbanStoreLayout cartOpenExternal={cartOpen} onCartOpenChangeExternal={setCartOpen}>
            <Head title="Vape House · Desechables, Pods & Sales" />

            {/* 1. HERO SECTION ON PAPER BACKGROUND */}
            <section className="relative overflow-hidden pt-8 pb-12 sm:pt-12 sm:pb-16">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
                    {/* Left Headline Column */}
                    <div className="lg:col-span-6">
                        <h1 className="anim-hero-enter font-display text-6xl leading-[0.92] tracking-tight text-[#0D0D0C] uppercase sm:text-7xl xl:text-[5.25rem]">
                            <span className="block">VAPERS DE</span>
                            <span className="mt-1 block">
                                <LimeHighlight animate>OTRO NIVEL</LimeHighlight>
                            </span>
                            <span className="mt-1 block">EN TODA</span>
                            <span className="mt-1 flex items-center gap-3">
                                <span>COLOMBIA</span>
                                <AcidAsterisk className="h-11 w-11 sm:h-14 sm:w-14" />
                            </span>
                        </h1>

                        <p className="anim-hero-delay-1 mt-6 max-w-md text-base leading-relaxed text-[#2F2E2A]">
                            Desechables de alto puff, pods metálicos y sales originales en Colombia. Activa tu cuenta para desbloquear{' '}
                            <span className="relative inline-block font-bold text-[#0D0D0C]">
                                cupones, regalos y puntos
                                <HandUnderline className="absolute -bottom-1.5 left-0" />
                            </span>{' '}
                            en cada pedido.
                        </p>

                        <div className="anim-hero-delay-2 mt-8 flex flex-wrap items-center gap-4">
                            <BrushLink href={route('catalog.index')}>EXPLORAR CATÁLOGO</BrushLink>
                            {!auth.user && (
                                <Link
                                    href={route('register')}
                                    className="border-b-2 border-[#0D0D0C] pb-0.5 text-xs font-bold tracking-[0.14em] text-[#0D0D0C] uppercase hover:text-[#57564F]"
                                >
                                    CREAR CUENTA Y GANAR PUNTOS
                                </Link>
                            )}
                        </div>
                    </div>

                    {/* Right Collage Artwork Column */}
                    <div className="relative lg:col-span-6">
                        <div className="anim-collage-enter relative mx-auto max-w-[405px]">
                            {/* Tilted dark stat/promo scrap card */}
                            <div className="anim-collage-scrap absolute -bottom-3 -left-4 z-20 hidden -rotate-6 border border-white/20 bg-[#0D0D0C] p-3.5 text-[#EAE8E0] shadow-xl sm:block">
                                <TapeStrip className="absolute -top-2 left-4 rotate-3" />
                                <p className="font-display text-lg leading-tight tracking-wide text-[#C8DF2D] uppercase">
                                    VAPOR IS
                                    <br />A CULTURE
                                </p>
                                <p className="mt-1 text-[10px] font-semibold tracking-widest text-[#A6A49B] uppercase">ENVÍOS COLOMBIA · COP</p>
                            </div>

                            {/* Main Interactive Animated Bust Collage */}
                            <HeroStatueVape />
                        </div>
                    </div>
                </div>
            </section>

            {/* 2. DARK TORN-EDGE BAND (CATEGORIES + SHIPPING RATES) */}
            <TornEdgeDivider fill="#0D0D0C" />
            <section className="urban-grain-dark py-12 text-[#EAE8E0] sm:py-16">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="grid gap-10 lg:grid-cols-12">
                        {/* Left Heading Column */}
                        <div className="lg:col-span-3">
                            <h2 className="font-display text-4xl leading-[0.95] tracking-tight uppercase sm:text-5xl">
                                <span className="block text-[#EAE8E0]">QUÉ</span>
                                <span className="block text-[#C8DF2D]">RODAMOS</span>
                            </h2>
                            <ScribbleArrow className="mt-4" />
                            <p className="mt-4 text-xs leading-relaxed text-[#A6A49B]">
                                Curaduría 100% original con tarifas claras por transportadora en toda Colombia.
                            </p>
                        </div>

                        {/* Right 4 Columns */}
                        <RevealOnce className="grid gap-8 sm:grid-cols-2 lg:col-span-9 lg:grid-cols-4">
                            {categories.map((cat) => (
                                <Link
                                    key={cat.id}
                                    href={route('catalog.index', { category: cat.slug })}
                                    className="anim-stagger-child group flex flex-col justify-between border-l border-white/15 pl-4 transition-colors hover:border-[#C8DF2D]"
                                >
                                    <div>
                                        <div className="mb-3">{categoryIcon(cat.iconKey)}</div>
                                        <h3 className="text-sm font-bold tracking-[0.12em] text-[#EAE8E0] uppercase group-hover:text-[#C8DF2D]">
                                            {cat.name}
                                        </h3>
                                        <p className="mt-2 text-xs leading-relaxed text-[#A6A49B]">{cat.description}</p>
                                    </div>
                                    <span className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#EAE8E0] group-hover:text-[#C8DF2D]">
                                        <span>{cat.productsCount} refs</span>
                                        <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
                                            →
                                        </span>
                                    </span>
                                </Link>
                            ))}
                        </RevealOnce>
                    </div>

                    {/* Shipping strip defined by company */}
                    {shippingHighlights.length > 0 && (
                        <div className="mt-12 grid gap-3 border-t border-white/15 pt-8 sm:grid-cols-3">
                            {shippingHighlights.map((rate) => (
                                <div key={rate.rateId} className="flex items-start gap-3 border border-white/10 bg-[#161614] p-3.5">
                                    <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#C8DF2D]" />
                                    <div className="min-w-0 text-xs">
                                        <p className="font-bold text-[#F4F2EA] uppercase">
                                            {rate.carrierName} · {formatCop(rate.baseRateCop, false)}
                                        </p>
                                        <p className="mt-0.5 text-[#A6A49B]">
                                            {rate.zoneName} ({rate.estimatedDaysMin}–{rate.estimatedDaysMax} días)
                                            {rate.freeShippingThresholdCop
                                                ? ` · Gratis desde ${formatCop(rate.freeShippingThresholdCop, false)}`
                                                : ''}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>
            <TornEdgeDivider fill="#0D0D0C" flip />

            {/* 3. EXPANDED CATALOG EXHIBITION (SPOTLIGHT POSTER + COLLAGE WALL) */}
            <section className="py-16 sm:py-24">
                <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
                    <div className="mb-8 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                        <div>
                            <p className="text-[11px] font-bold tracking-[0.2em] text-[#57564F] uppercase">
                                CATÁLOGO ACTIVO · STOCK INMEDIATO EN COLOMBIA
                            </p>
                            <h2 className="font-display mt-2 text-4xl leading-[0.95] tracking-tight uppercase sm:text-5xl lg:text-6xl">
                                <span className="block">DROPS QUE</span>
                                <span className="mt-1 block">
                                    <LimeHighlight>ESTÁN SONANDO</LimeHighlight>
                                </span>
                            </h2>
                            <div className="mt-3 flex items-center gap-3">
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

                    {/* Interactive Category Filter Strip */}
                    {showcaseCategories.length > 0 && (
                        <div className="mb-8 flex flex-wrap items-center gap-2.5 border-y border-[#0D0D0C]/15 py-3.5">
                            <button
                                type="button"
                                onClick={() => handleSelectCategory('all')}
                                className={`anim-press cursor-pointer border-2 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.13em] uppercase transition-colors ${
                                    activeCategory === 'all'
                                        ? 'border-[#0D0D0C] bg-[#0D0D0C] text-[#C8DF2D]'
                                        : 'border-[#0D0D0C]/25 bg-[#F3F1EA] text-[#111110] hover:border-[#0D0D0C]'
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
                                        className={`anim-press cursor-pointer border-2 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.13em] uppercase transition-colors ${
                                            active
                                                ? 'border-[#0D0D0C] bg-[#0D0D0C] text-[#C8DF2D]'
                                                : 'border-[#0D0D0C]/25 bg-[#F3F1EA] text-[#111110] hover:border-[#0D0D0C]'
                                        }`}
                                    >
                                        {cat.name} ({count})
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Flagship Drop Poster Spread */}
                    <RevealOnce className="anim-reveal-clip">
                        {activeSpotlight && (
                            <HomeDropSpotlight key={activeSpotlight.id} product={activeSpotlight} onAdded={() => setCartOpen(true)} />
                        )}
                    </RevealOnce>

                    {/* Expanded Catalog Collage Grid */}
                    <RevealOnce className="anim-reveal-clip">
                        {gridDrops.length > 0 && (
                            <div className="mt-10 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
                                {gridDrops.map((product, index) => (
                                    <ProductCollageCard
                                        key={product.id}
                                        product={product}
                                        tilt={index % 3 === 0 ? 'left' : index % 3 === 2 ? 'right' : 'none'}
                                        onAdded={() => setCartOpen(true)}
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

            {/* 4. SPLIT LOWER COLLAGE ("SOBRE NOSOTROS" DARK + ACID-LIME POSTER CTA) */}
            <section id="beneficios" className="grid lg:grid-cols-2">
                {/* Left Dark Distressed Manifesto + Studio Collage */}
                <div className="urban-grain-dark relative flex flex-col justify-between px-6 py-14 text-[#EAE8E0] sm:px-10 lg:px-14">
                    <div>
                        <p className="text-xs font-bold tracking-[0.18em] text-[#A6A49B] uppercase">— CLUB VAPRZ</p>
                        <div className="mt-4 grid gap-6 sm:grid-cols-12 sm:items-center">
                            <div className="sm:col-span-7">
                                <h2 className="text-2xl leading-snug font-medium text-[#F4F2EA] sm:text-3xl">
                                    En nuestra tienda cada compra con cuenta suma{' '}
                                    <span className="inline-block border-b-2 border-[#C8DF2D] text-[#C8DF2D]">puntos, cupones y regalos reales.</span>
                                </h2>
                                <p className="mt-4 text-xs leading-relaxed text-[#A6A49B]">
                                    Cada $1.000 COP te da 1 punto redimible en tu siguiente pedido. Además, al superar los montos activos desbloqueas
                                    repuestos y vapers gratis automáticamente en tu carrito.
                                </p>
                            </div>

                            <RevealOnce className="anim-reveal-clip relative sm:col-span-5">
                                <div className="relative rotate-3 border-2 border-[#EAE8E0]/20 bg-[#181816] p-1.5 shadow-xl">
                                    <TapeStrip className="absolute -top-2 left-1/2 -translate-x-1/2 -rotate-6" />
                                    <img
                                        src="/images/collage/about-studio.webp"
                                        alt="Tienda física VAPRZ"
                                        width={1200}
                                        height={896}
                                        decoding="async"
                                        className="aspect-[4/3] w-full object-cover contrast-125 grayscale"
                                    />
                                </div>
                                <span className="font-hand mt-2 block text-right text-xl text-[#C8DF2D]">pure cloud!</span>
                            </RevealOnce>
                        </div>

                        {/* Coupons & Gift tiers */}
                        <div className="mt-8 grid gap-3 sm:grid-cols-2">
                            {activeCoupons.slice(0, 2).map((coupon) => (
                                <div key={coupon.id} className="border border-white/15 bg-[#161614] p-3">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#C8DF2D] uppercase">
                                        <Tag className="h-3.5 w-3.5" />
                                        <span>CÓDIGO: {coupon.code}</span>
                                    </div>
                                    <p className="mt-1 text-xs font-semibold text-[#F4F2EA]">{coupon.name}</p>
                                    <p className="mt-0.5 text-[11px] text-[#A6A49B]">Mínimo {formatCop(coupon.minOrderCop, false)} COP</p>
                                </div>
                            ))}
                        </div>

                        {activeGifts.length > 0 && (
                            <div className="mt-3 border border-[#C8DF2D]/40 bg-[#161614] p-3">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#C8DF2D] uppercase">
                                    <Gift className="h-3.5 w-3.5" />
                                    <span>REGALOS POR COMPRA ACTIVOS</span>
                                </div>
                                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#EAE8E0]">
                                    {activeGifts.map((gift) => (
                                        <span key={gift.id}>
                                            Desde <strong>{formatCop(gift.minOrderCop, false)}</strong> → {gift.giftLabel}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/15 pt-6">
                        <div>
                            <p className="font-display text-3xl text-[#C8DF2D] sm:text-4xl">50+</p>
                            <p className="mt-1 text-[10px] font-bold tracking-wider text-[#A6A49B] uppercase">SABORES EN STOCK</p>
                        </div>
                        <div>
                            <p className="font-display text-3xl text-[#C8DF2D] sm:text-4xl">100%</p>
                            <p className="mt-1 text-[10px] font-bold tracking-wider text-[#A6A49B] uppercase">SELLOS ORIGINALES</p>
                        </div>
                        <div>
                            <p className="font-display text-3xl text-[#C8DF2D] sm:text-4xl">24H</p>
                            <p className="mt-1 text-[10px] font-bold tracking-wider text-[#A6A49B] uppercase">DESPACHO BOGOTÁ</p>
                        </div>
                    </div>
                </div>

                {/* Right Acid-Lime Poster CTA with Hand Cutout */}
                <div className="relative overflow-hidden bg-[#C8DF2D] px-6 pt-14 pb-0 text-[#0D0D0C] sm:px-10 lg:px-14">
                    <div className="grid h-full gap-6 sm:grid-cols-12">
                        <div className="flex flex-col justify-between pb-14 sm:col-span-7">
                            <div>
                                <span className="inline-flex items-center gap-1.5 bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-[#C8DF2D] uppercase">
                                    <Sparkles className="h-3.5 w-3.5" />
                                    MEMBRESÍA GRATIS 18+
                                </span>
                                <h2 className="font-display mt-4 text-5xl leading-[0.9] tracking-tight uppercase sm:text-6xl">
                                    ¿LISTO PARA TU PRÓXIMO DROP?
                                </h2>
                                <p className="mt-4 max-w-sm text-sm leading-relaxed font-medium text-[#1D1D1A]">
                                    Registra tu cuenta para guardar direcciones en Colombia, aplicar cupones y llevarte regalos automáticos según el
                                    valor de tu carrito.
                                </p>
                            </div>

                            <div className="mt-8">
                                <BrushLink href={auth.user ? route('dashboard') : route('register')}>
                                    {auth.user ? 'IR A MI CUENTA' : 'CREAR MI CUENTA'}
                                </BrushLink>
                            </div>
                        </div>

                        <div className="relative flex items-end justify-end sm:col-span-5">
                            <span className="font-hand absolute top-2 right-2 -rotate-12 text-3xl font-bold text-[#0D0D0C]">let's go!</span>
                            <img
                                src="/images/collage/urban-hand-vape.webp"
                                alt="Mano sosteniendo pod VAPRZ"
                                width={896}
                                height={1200}
                                decoding="async"
                                className="max-h-[360px] w-auto object-contain mix-blend-multiply brightness-110 contrast-125"
                            />
                        </div>
                    </div>
                </div>
            </section>
        </UrbanStoreLayout>
    );
}
