import { RevealOnce } from '@/components/urban/RevealOnce';
import { TapeStrip } from '@/components/urban/UrbanPrimitives';
import { buildResponsiveImageProps, CARD_IMAGE_SIZES, useDecodedImage } from '@/lib/imagePreload';
import { formatCop } from '@/lib/money';
import { ensureCsrfCookie } from '@/lib/storefrontContext';
import { Link, router } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { type CSSProperties, useState } from 'react';

interface ProductCollageCardProps {
    product: App.Domains.Catalog.DTOs.ProductCardData;
    onAdded?: () => void;
    tilt?: 'left' | 'right' | 'none';
    revealIndex?: number;
    priority?: boolean;
}

export function ProductCollageCard({ product, onAdded, tilt, revealIndex = 0, priority = false }: ProductCollageCardProps) {
    const [adding, setAdding] = useState(false);
    const { imgRef, ready: imgReady, onLoad: onImgLoad } = useDecodedImage(product.imagePath, CARD_IMAGE_SIZES);
    const responsiveProps = buildResponsiveImageProps(product.imagePath, CARD_IMAGE_SIZES);
    const defaultVariant = product.variants.find((variant) => variant.id === product.defaultVariantId) ?? product.variants[0] ?? null;
    const [selectedVariantId, setSelectedVariantId] = useState<number>(defaultVariant?.id ?? product.defaultVariantId);

    const activeVariant = product.variants.find((variant) => variant.id === selectedVariantId) ?? defaultVariant;
    const displayPrice = activeVariant?.priceCop ?? product.minPriceCop;
    const displayCompareAt = activeVariant?.compareAtPriceCop ?? product.compareAtPriceCop;
    const activeStock = activeVariant ? activeVariant.availableStock : product.totalStock;
    const discountPct =
        displayCompareAt && displayCompareAt > displayPrice ? Math.round(((displayCompareAt - displayPrice) / displayCompareAt) * 100) : null;

    const specLabel = product.puffsCount
        ? `${product.puffsCount.toLocaleString('es-CO')} PUFFS`
        : product.batteryMah
          ? `${product.batteryMah} MAH`
          : product.capacityMl
            ? `${product.capacityMl} ML`
            : null;

    const handleQuickAdd = async () => {
        const variantId = activeVariant?.id ?? product.defaultVariantId;
        if (!variantId || activeStock <= 0) return;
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

    const resolvedTilt = tilt ?? (revealIndex % 3 === 0 ? 'left' : revealIndex % 3 === 2 ? 'right' : 'none');
    const tiltVars: Record<'left' | 'right' | 'none', string> = {
        left: 'md:[--poster-tilt:-0.7deg]',
        right: 'md:[--poster-tilt:0.7deg]',
        none: '[--poster-tilt:0deg]',
    };
    const enterRots: Record<'left' | 'right' | 'none', string> = {
        left: '-2.4deg',
        right: '2.5deg',
        none: '1.4deg',
    };
    const posterStyle = {
        '--poster-delay': `${(revealIndex % 3) * 80}ms`,
        '--poster-enter-rot': enterRots[resolvedTilt],
    } as CSSProperties;

    return (
        <RevealOnce
            as="article"
            readyWhen={imgReady}
            style={posterStyle}
            className={`anim-poster-slap group relative flex flex-col ${tiltVars[resolvedTilt]}`}
        >
            <div className="anim-poster-hover relative flex flex-1 flex-col">
                {/* Brushed dark paint halo underneath pasted card */}
                <span
                    aria-hidden="true"
                    className="poster-halo urban-torn-card wall-ink pointer-events-none absolute inset-x-1 top-2 -bottom-2 translate-x-1 bg-[#0D0D0C]/20"
                />
                <TapeStrip className="absolute -top-2 left-5 z-20 -rotate-6" stripClassName="poster-tape poster-tape-left" />
                <TapeStrip className="absolute -top-2 right-6 z-20 rotate-6 opacity-80" stripClassName="poster-tape poster-tape-right" />
                <div className="poster-sheet urban-torn-card urban-grain-dark relative flex flex-1 flex-col p-3.5 text-[#EAE8E0]">
                    <Link href={route('catalog.show', product.slug)} className="relative block overflow-hidden bg-[#191917]">
                        <span className="poster-photo-wipe block aspect-[16/11] w-full overflow-hidden">
                            <img
                                ref={imgRef}
                                src={product.imagePath}
                                {...responsiveProps}
                                alt={product.name}
                                width={960}
                                height={717}
                                loading={priority ? 'eager' : 'lazy'}
                                decoding="async"
                                onLoad={onImgLoad}
                                onError={onImgLoad}
                                className="h-full w-full object-cover contrast-125 grayscale transition-[transform,filter] duration-300 ease-[var(--ease-out)] group-hover:scale-105 group-hover:grayscale-0"
                            />
                        </span>
                        {/* Category / Drop Lime Pill */}
                        <span className="absolute bottom-3 left-3 bg-[#C8DF2D] px-2.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-[#0D0D0C] uppercase">
                            {product.categoryName}
                        </span>
                        <div className="absolute top-3 right-3 flex items-center gap-1.5">
                            {discountPct && (
                                <span className="bg-[#C8DF2D] px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#0D0D0C] uppercase">
                                    -{discountPct}%
                                </span>
                            )}
                            {product.badgeText && (
                                <span className="border border-[#EAE8E0]/40 bg-[#0D0D0C]/85 px-2 py-0.5 text-[10px] font-bold tracking-[0.12em] text-[#EAE8E0] uppercase">
                                    {product.badgeText}
                                </span>
                            )}
                        </div>
                    </Link>

                    <div className="flex flex-1 flex-col justify-between pt-4 pb-1">
                        <div>
                            <p className="text-[10px] font-semibold tracking-[0.16em] text-[#A6A49B] uppercase">
                                {product.brandName}
                                {specLabel ? ` · ${specLabel}` : ''}
                            </p>
                            <Link href={route('catalog.show', product.slug)}>
                                <h3 className="mt-0.5 truncate text-lg font-bold tracking-tight text-[#F4F2EA] group-hover:text-[#C8DF2D]">
                                    {product.name}
                                </h3>
                            </Link>

                            <p className="mt-1 line-clamp-1 text-xs text-[#A6A49B]">
                                {product.tagline || `${product.variants.length} variantes disponibles`}
                            </p>

                            {product.variants.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-1.5">
                                    {product.variants.slice(0, 3).map((variant) => {
                                        const selected = activeVariant?.id === variant.id;
                                        const chipLabel =
                                            variant.nicotineMg > 0
                                                ? `${variant.flavor} · ${variant.nicotineMg}mg`
                                                : variant.colorName || variant.flavor;

                                        return (
                                            <button
                                                key={variant.id}
                                                type="button"
                                                onClick={() => setSelectedVariantId(variant.id)}
                                                className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                                    selected
                                                        ? 'border-[#C8DF2D] bg-[#C8DF2D]/15 text-[#C8DF2D]'
                                                        : 'border-white/15 bg-white/[0.03] text-[#B8B5AC] hover:border-white/40 hover:text-[#F4F2EA]'
                                                }`}
                                            >
                                                {chipLabel}
                                            </button>
                                        );
                                    })}
                                    {product.variants.length > 3 && (
                                        <Link
                                            href={route('catalog.show', product.slug)}
                                            className="border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-[#A6A49B] hover:border-[#C8DF2D] hover:text-[#C8DF2D]"
                                        >
                                            +{product.variants.length - 3}
                                        </Link>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                            <div>
                                <div className="flex items-baseline gap-2">
                                    <span className="font-display text-2xl tracking-wide text-[#C8DF2D]">{formatCop(displayPrice, false)}</span>
                                    <span className="text-[10px] font-semibold text-[#A6A49B]">COP</span>
                                </div>
                                {displayCompareAt && displayCompareAt > displayPrice && (
                                    <span className="text-[11px] text-[#78756C] line-through">{formatCop(displayCompareAt, false)}</span>
                                )}
                            </div>

                            <div className="flex items-center gap-1.5">
                                <Link
                                    href={route('catalog.show', product.slug)}
                                    className="border border-white/20 px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-[#EAE8E0] uppercase hover:border-[#C8DF2D] hover:text-[#C8DF2D]"
                                >
                                    DETALLE
                                </Link>
                                <button
                                    type="button"
                                    disabled={adding || activeStock <= 0}
                                    onClick={handleQuickAdd}
                                    title={activeStock > 0 ? 'Agregar rápido al carrito' : 'Agotado'}
                                    className="anim-press inline-flex cursor-pointer items-center gap-1 bg-[#C8DF2D] px-3 py-1.5 text-[10px] font-bold tracking-wider text-[#0D0D0C] uppercase hover:bg-[#D6EE36] disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    {activeStock > 0 ? (adding ? '...' : 'ADD') : 'AGOTADO'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </RevealOnce>
    );
}
