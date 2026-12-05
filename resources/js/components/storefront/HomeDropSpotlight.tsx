import { RevealOnce } from '@/components/urban/RevealOnce';
import { BrushButton, TapeStrip } from '@/components/urban/UrbanPrimitives';
import { buildResponsiveImageProps, SPOTLIGHT_IMAGE_SIZES, useDecodedImage } from '@/lib/imagePreload';
import { formatCop } from '@/lib/money';
import { ensureCsrfCookie } from '@/lib/storefrontContext';
import { Link, router } from '@inertiajs/react';
import { ArrowUpRight, Check, PackageCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

interface HomeDropSpotlightProps {
    product: App.Domains.Catalog.DTOs.ProductCardData;
    onAdded?: () => void;
}

export function HomeDropSpotlight({ product, onAdded }: HomeDropSpotlightProps) {
    const defaultVariant = product.variants.find((variant) => variant.id === product.defaultVariantId) ?? product.variants[0] ?? null;
    const [selectedVariantId, setSelectedVariantId] = useState<number>(defaultVariant?.id ?? product.defaultVariantId);
    const [adding, setAdding] = useState(false);
    const { imgRef, ready: imgReady, onLoad: onImgLoad } = useDecodedImage(product.imagePath, SPOTLIGHT_IMAGE_SIZES);
    const responsiveProps = buildResponsiveImageProps(product.imagePath, SPOTLIGHT_IMAGE_SIZES);

    useEffect(() => {
        const nextDefault = product.variants.find((variant) => variant.id === product.defaultVariantId) ?? product.variants[0] ?? null;
        setSelectedVariantId(nextDefault?.id ?? product.defaultVariantId);
    }, [product]);

    const activeVariant = product.variants.find((variant) => variant.id === selectedVariantId) ?? defaultVariant;
    const priceCop = activeVariant?.priceCop ?? product.minPriceCop;
    const compareAtCop = activeVariant?.compareAtPriceCop ?? product.compareAtPriceCop;
    const stock = activeVariant ? activeVariant.availableStock : product.totalStock;
    const discountPct = compareAtCop && compareAtCop > priceCop ? Math.round(((compareAtCop - priceCop) / compareAtCop) * 100) : null;

    const specs = [
        product.puffsCount ? `${product.puffsCount.toLocaleString('es-CO')} PUFFS` : null,
        product.batteryMah ? `${product.batteryMah} MAH` : null,
        product.capacityMl ? `${product.capacityMl} ML` : null,
    ].filter(Boolean) as string[];

    const handleAddSpotlight = async () => {
        const variantId = activeVariant?.id ?? product.defaultVariantId;
        if (!variantId || stock <= 0) return;

        setAdding(true);
        await ensureCsrfCookie();
        router.post(
            route('cart.add'),
            {
                variant_id: variantId,
                quantity: 1,
            },
            {
                preserveScroll: true,
                onSuccess: () => onAdded?.(),
                onFinish: () => setAdding(false),
            },
        );
    };

    return (
        <RevealOnce as="div" readyWhen={imgReady} className="anim-poster-slap [--poster-enter-rot:-1.2deg]">
            <div className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
                {/* Left Collage Visual Poster */}
                <div className="relative lg:col-span-6">
                    <span
                        aria-hidden="true"
                        className="poster-halo urban-torn-card wall-ink pointer-events-none absolute inset-x-1 top-2 -bottom-2 translate-x-1 bg-[#0D0D0C]/20"
                    />
                    <TapeStrip className="absolute -top-2.5 left-8 z-20 -rotate-6" stripClassName="poster-tape poster-tape-left" />
                    <TapeStrip className="absolute -top-2.5 right-8 z-20 rotate-6 opacity-85" stripClassName="poster-tape poster-tape-right" />
                    <div className="poster-sheet urban-torn-card urban-grain-dark group relative h-full p-3 text-[#EAE8E0] sm:p-4">
                        <Link href={route('catalog.show', product.slug)} className="relative block h-full min-h-[260px] overflow-hidden bg-[#191917]">
                            <span className="poster-photo-wipe block h-full w-full">
                                <img
                                    ref={imgRef}
                                    src={product.imagePath}
                                    {...responsiveProps}
                                    alt={product.name}
                                    width={960}
                                    height={717}
                                    loading="lazy"
                                    decoding="async"
                                    onLoad={onImgLoad}
                                    onError={onImgLoad}
                                    className="h-full max-h-[420px] w-full object-cover contrast-125 grayscale transition-[transform,filter] duration-300 ease-[var(--ease-out)] group-hover:scale-105 group-hover:grayscale-0"
                                />
                            </span>
                            <span className="absolute bottom-4 left-4 bg-[#C8DF2D] px-3 py-1 text-[11px] font-bold tracking-[0.16em] text-[#0D0D0C] uppercase">
                                DROP PRINCIPAL · {product.categoryName}
                            </span>
                            <div className="absolute top-4 right-4 flex items-center gap-2">
                                {discountPct && (
                                    <span className="bg-[#C8DF2D] px-2.5 py-1 text-[11px] font-extrabold tracking-wider text-[#0D0D0C] uppercase">
                                        AHORRA {discountPct}%
                                    </span>
                                )}
                                {product.badgeText && (
                                    <span className="border border-[#EAE8E0]/40 bg-[#0D0D0C]/90 px-2.5 py-1 text-[11px] font-bold tracking-[0.14em] text-[#EAE8E0] uppercase">
                                        {product.badgeText}
                                    </span>
                                )}
                            </div>
                        </Link>
                    </div>
                </div>

                {/* Right Spec & Flavor Selection Sheet */}
                <div className="poster-spec-sheet flex flex-col justify-between border-y-2 border-[#0D0D0C]/40 bg-transparent px-1 py-6 text-[#0D0D0C] sm:px-4 sm:py-8 lg:col-span-6">
                    <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold tracking-[0.18em] text-[#57564F] uppercase">
                                {product.brandName} · {product.categoryName}
                            </span>
                            <span className="inline-flex items-center gap-1.5 bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#C8DF2D] uppercase">
                                <PackageCheck className="h-3.5 w-3.5" />
                                {stock > 0 ? `${stock} EN STOCK` : 'AGOTADO'}
                            </span>
                        </div>

                        <Link href={route('catalog.show', product.slug)} className="mt-3 block">
                            <h3 className="font-display text-4xl leading-[0.95] tracking-tight text-[#0D0D0C] uppercase transition-colors hover:text-[#43423C] sm:text-5xl">
                                {product.name}
                            </h3>
                        </Link>

                        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#3C3B36]">
                            {product.tagline || `${product.variants.length} configuraciones disponibles para entrega inmediata en Colombia.`}
                        </p>

                        {specs.length > 0 && (
                            <div className="mt-4 flex flex-wrap gap-2">
                                {specs.map((spec) => (
                                    <span
                                        key={spec}
                                        className="border border-[#0D0D0C]/30 bg-[#EAE8E0] px-2.5 py-1 text-[11px] font-bold tracking-[0.12em] text-[#0D0D0C] uppercase"
                                    >
                                        {spec}
                                    </span>
                                ))}
                            </div>
                        )}

                        {/* Variant Selector directly inside Spotlight */}
                        {product.variants.length > 0 && (
                            <div className="mt-6">
                                <p className="text-[11px] font-bold tracking-[0.16em] text-[#57564F] uppercase">
                                    Sabor / Variante seleccionada ({product.variants.length})
                                </p>
                                <div className="mt-2.5 flex flex-wrap gap-2">
                                    {product.variants.map((variant) => {
                                        const isSelected = activeVariant?.id === variant.id;
                                        const label =
                                            variant.nicotineMg > 0
                                                ? `${variant.flavor} · ${variant.nicotineMg}mg`
                                                : variant.colorName || variant.flavor;

                                        return (
                                            <button
                                                key={variant.id}
                                                type="button"
                                                disabled={variant.availableStock <= 0}
                                                onClick={() => setSelectedVariantId(variant.id)}
                                                className={`anim-press inline-flex cursor-pointer items-center gap-2 border-2 px-3 py-1.5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                                    isSelected
                                                        ? 'border-[#0D0D0C] bg-[#C8DF2D] text-[#0D0D0C]'
                                                        : 'border-[#0D0D0C]/25 bg-[#EAE8E0] text-[#111110] hover:border-[#0D0D0C]'
                                                }`}
                                            >
                                                {variant.colorHex && (
                                                    <span
                                                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#0D0D0C]/40"
                                                        style={{ backgroundColor: variant.colorHex }}
                                                    />
                                                )}
                                                <span>{label}</span>
                                                {isSelected && <Check className="h-3.5 w-3.5" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="mt-7 flex flex-col gap-4 border-t-2 border-[#0D0D0C]/15 pt-5 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <div className="flex items-baseline gap-2.5">
                                <span className="font-display text-4xl leading-none tracking-tight text-[#0D0D0C]">{formatCop(priceCop, false)}</span>
                                <span className="text-xs font-bold tracking-wider text-[#57564F] uppercase">COP</span>
                            </div>
                            {compareAtCop && compareAtCop > priceCop && (
                                <p className="mt-1 text-xs text-[#6B6961] line-through">{formatCop(compareAtCop)}</p>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <BrushButton type="button" disabled={adding || stock <= 0} onClick={handleAddSpotlight}>
                                {stock > 0 ? (adding ? 'AGREGANDO...' : 'AGREGAR A LA BOLSA') : 'AGOTADO'}
                            </BrushButton>
                            <Link
                                href={route('catalog.show', product.slug)}
                                className="inline-flex items-center gap-1.5 border-b-2 border-[#0D0D0C] pb-1 text-xs font-bold tracking-[0.14em] text-[#0D0D0C] uppercase hover:text-[#57564F]"
                            >
                                <span>VER FICHA</span>
                                <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </RevealOnce>
    );
}
