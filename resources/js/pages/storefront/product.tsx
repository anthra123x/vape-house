import { ProductCollageCard } from '@/components/storefront/ProductCollageCard';
import { ProductTechSpecs } from '@/components/storefront/ProductTechSpecs';
import { WhatsAppInquiryAction } from '@/components/storefront/WhatsAppContact';
import { BrushButton, InkDivider, InkStrokeBackdrop, InkTag, LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { CARD_IMAGE_SIZES, preloadImageBatch, PRODUCT_HERO_IMAGE_SIZES } from '@/lib/imagePreload';
import { formatCop } from '@/lib/money';
import { ensureCsrfCookie } from '@/lib/storefrontContext';
import { localizeBadgeText, localizeCategoryName } from '@/lib/storefrontLabels';
import { type SharedData } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Check, Minus, Plus, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ProductShowProps {
    product: App.Domains.Catalog.DTOs.ProductDetailData;
    related: App.Domains.Catalog.DTOs.ProductCardData[];
}

export default function ProductShow({ product, related }: ProductShowProps) {
    const { store } = usePage<SharedData>().props;
    const { card } = product;
    const defaultVariant = card.variants.find((v) => v.id === card.defaultVariantId) ?? card.variants[0];

    const [selectedVariantId, setSelectedVariantId] = useState<number>(defaultVariant?.id ?? 0);
    const [quantity, setQuantity] = useState<number>(1);
    const [adding, setAdding] = useState(false);
    const [cartOpen, setCartOpen] = useState(false);

    useEffect(() => {
        const galleryItems = product.galleryPaths.map((src) => ({ src, sizes: PRODUCT_HERO_IMAGE_SIZES }));
        return preloadImageBatch([
            { src: card.imagePath, sizes: PRODUCT_HERO_IMAGE_SIZES },
            ...galleryItems,
            ...related.map((item) => ({ src: item.imagePath, sizes: CARD_IMAGE_SIZES })),
        ]);
    }, [card.imagePath, product.galleryPaths, related]);

    const categoryLabel = localizeCategoryName(card.categoryName);
    const badgeLabel = localizeBadgeText(card.badgeText);

    const activeVariant = card.variants.find((v) => v.id === selectedVariantId) ?? defaultVariant;

    const handleAddToCart = async () => {
        if (!activeVariant || activeVariant.availableStock <= 0) return;
        setAdding(true);
        await ensureCsrfCookie();
        router.post(
            route('cart.add'),
            { variant_id: activeVariant.id, quantity },
            {
                preserveScroll: true,
                onSuccess: () => setCartOpen(true),
                onFinish: () => setAdding(false),
            },
        );
    };

    return (
        <UrbanStoreLayout cartOpenExternal={cartOpen} onCartOpenChangeExternal={setCartOpen}>
            <Head title={card.name} />

            <section className="mx-auto max-w-7xl overflow-x-clip px-4 py-10 sm:px-6 lg:px-8">
                <div className="mb-6 flex items-center gap-2 text-xs font-bold tracking-wider text-[#57564F] uppercase">
                    <Link href={route('catalog.index')} className="hover:text-[#0D0D0C]">
                        CATÁLOGO
                    </Link>
                    <span>/</span>
                    <Link href={route('catalog.index', { category: card.categorySlug })} className="hover:text-[#0D0D0C]">
                        {categoryLabel}
                    </Link>
                    <span>/</span>
                    <span className="text-[#0D0D0C]">{card.name}</span>
                </div>

                <div className="grid gap-10 lg:grid-cols-12">
                    <div className="min-w-0 lg:col-span-6">
                        <ProductTechSpecs
                            card={card}
                            galleryPaths={product.galleryPaths}
                            coilResistance={product.coilResistance}
                            activeSku={activeVariant?.sku}
                            activeVariant={activeVariant}
                        />
                    </div>

                    <div className="flex min-w-0 flex-col justify-between lg:col-span-6">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <InkTag tone="dark">{categoryLabel}</InkTag>
                                {badgeLabel && <InkTag tone="lime">{badgeLabel}</InkTag>}
                            </div>

                            <h1 className="font-display mt-3 text-4xl leading-[0.95] uppercase sm:text-5xl">{card.name}</h1>

                            {card.tagline && <p className="mt-2 text-sm font-semibold text-[#57564F]">{card.tagline}</p>}

                            <InkDivider className="mt-5" />
                            <div className="flex flex-wrap items-baseline gap-3 py-3.5">
                                <span className="font-display text-4xl text-[#0D0D0C]">
                                    <LimeHighlight>{formatCop(activeVariant?.priceCop ?? card.minPriceCop)}</LimeHighlight>
                                </span>
                                {activeVariant?.compareAtPriceCop && activeVariant.compareAtPriceCop > activeVariant.priceCop && (
                                    <span className="text-base text-[#57564F] line-through">{formatCop(activeVariant.compareAtPriceCop)}</span>
                                )}
                                <span className="ml-auto text-[11px] font-bold tracking-wider text-[#57564F] uppercase">
                                    IVA ({store.ivaRate}%) incluido
                                </span>
                            </div>
                            <InkDivider />

                            <p className="mt-5 text-sm leading-relaxed text-[#2E2E2A]">{product.description}</p>

                            <div className="mt-6">
                                <div className="flex items-center justify-between text-xs font-bold tracking-wider uppercase">
                                    <span>ELIGE SABOR / VARIANTE</span>
                                    <span className="text-[#57564F]">
                                        {activeVariant && activeVariant.availableStock > 0
                                            ? `${activeVariant.availableStock} unidades disponibles`
                                            : 'Agotado'}
                                    </span>
                                </div>

                                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                                    {card.variants.map((variant, idx) => {
                                        const isSelected = variant.id === activeVariant?.id;
                                        const outOfStock = variant.availableStock <= 0;

                                        return (
                                            <button
                                                key={variant.id}
                                                type="button"
                                                disabled={outOfStock}
                                                aria-pressed={isSelected}
                                                onClick={() => {
                                                    setSelectedVariantId(variant.id);
                                                    setQuantity(1);
                                                }}
                                                className={`anim-press relative isolate flex cursor-pointer items-center justify-between p-3.5 text-left transition-transform hover:-translate-y-0.5 ${
                                                    isSelected ? 'text-[#EAE8E0]' : 'text-[#111110]'
                                                } ${outOfStock ? 'cursor-not-allowed opacity-45' : ''}`}
                                            >
                                                <InkStrokeBackdrop
                                                    tone={isSelected ? 'dark' : 'paper'}
                                                    strokeTone={isSelected ? 'ink' : 'soft'}
                                                    variant={(idx % 3) as 0 | 1 | 2}
                                                />
                                                <div className="relative z-10 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        {variant.colorHex && (
                                                            <span
                                                                className={`inline-block h-3 w-3 shrink-0 rounded-full border ${
                                                                    isSelected ? 'border-white/45' : 'border-[#0D0D0C]/35'
                                                                }`}
                                                                style={{ backgroundColor: variant.colorHex }}
                                                            />
                                                        )}
                                                        <span className="truncate text-xs font-bold">{variant.flavor}</span>
                                                    </div>
                                                    <p className={`mt-0.5 text-[11px] ${isSelected ? 'text-[#A6A49B]' : 'text-[#57564F]'}`}>
                                                        {variant.nicotineMg}mg · {formatCop(variant.priceCop, false)}
                                                    </p>
                                                </div>
                                                {isSelected && <Check className="relative z-10 h-4 w-4 shrink-0 text-[#C8DF2D]" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="mt-7 flex flex-wrap items-center gap-4">
                                <div className="relative isolate inline-flex items-center px-0.5">
                                    <InkStrokeBackdrop tone="paper" strokeTone="ink" variant={1} strokeWidth={1.8} />
                                    <button
                                        type="button"
                                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                                        className="relative z-10 inline-flex h-11 w-11 cursor-pointer items-center justify-center transition-colors hover:bg-[#0D0D0C]/8"
                                        aria-label="Restar unidad"
                                    >
                                        <Minus className="h-4 w-4" />
                                    </button>
                                    <span className="relative z-10 px-4 text-sm font-bold">{quantity}</span>
                                    <button
                                        type="button"
                                        onClick={() => setQuantity((q) => Math.min(activeVariant?.availableStock ?? 1, q + 1))}
                                        className="relative z-10 inline-flex h-11 w-11 cursor-pointer items-center justify-center transition-colors hover:bg-[#0D0D0C]/8"
                                        aria-label="Sumar unidad"
                                    >
                                        <Plus className="h-4 w-4" />
                                    </button>
                                </div>

                                <BrushButton
                                    type="button"
                                    disabled={adding || !activeVariant || activeVariant.availableStock <= 0}
                                    onClick={handleAddToCart}
                                    className="min-h-[46px] flex-1 py-3.5 text-sm"
                                >
                                    {activeVariant && activeVariant.availableStock > 0 ? (adding ? 'AGREGANDO...' : 'AGREGAR AL CARRITO') : 'AGOTADO'}
                                </BrushButton>
                            </div>

                            <WhatsAppInquiryAction whatsapp={store.whatsapp} productName={card.name} variantLabel={activeVariant?.flavor} />

                            <div className="relative isolate mt-5 flex items-start gap-2.5 p-3.5 text-xs text-[#43423C]">
                                <InkStrokeBackdrop tone="muted" strokeTone="soft" variant={2} strokeWidth={1.5} />
                                <ShieldAlert className="relative z-10 mt-0.5 h-4 w-4 shrink-0 text-[#0D0D0C]" />
                                <span className="relative z-10">
                                    Venta regulada {store.minAge}+ (Ley 2354/2024). Al entregar se verifica cédula física original. Consulta{' '}
                                    <Link href={route('legal.retract')} className="font-bold text-[#0D0D0C] underline">
                                        derecho de retracto
                                    </Link>
                                    .
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {related.length > 0 && (
                    <div className="mt-16 pt-2">
                        <InkDivider className="mb-10" />
                        <h2 className="font-display mb-6 text-3xl uppercase">
                            TAMBIÉN TE PUEDE <LimeHighlight>INTERESAR</LimeHighlight>
                        </h2>
                        <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 md:grid md:grid-cols-3 md:gap-x-7 md:gap-y-10 md:overflow-visible md:pb-0">
                            {related.map((item, index) => (
                                <div key={item.id} className="w-[82vw] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none">
                                    <ProductCollageCard product={item} revealIndex={index} priority onAdded={() => setCartOpen(true)} />
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </section>
        </UrbanStoreLayout>
    );
}
