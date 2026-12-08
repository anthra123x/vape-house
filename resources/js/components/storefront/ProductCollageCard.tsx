import { RevealOnce } from '@/components/urban/RevealOnce';
import { MuralProductCanvas, MuralProductFrame } from '@/components/urban/UrbanPrimitives';
import { buildResponsiveImageProps, CARD_IMAGE_SIZES, useDecodedImage } from '@/lib/imagePreload';
import { formatCop } from '@/lib/money';
import { ensureCsrfCookie } from '@/lib/storefrontContext';
import { localizeBadgeText, localizeCategoryName } from '@/lib/storefrontLabels';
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

export function ProductCollageCard({ product, onAdded, revealIndex = 0, priority = false }: ProductCollageCardProps) {
    const [adding, setAdding] = useState(false);
    const { imgRef, ready: imgReady, onLoad: onImgLoad } = useDecodedImage(product.imagePath, CARD_IMAGE_SIZES);
    const responsiveProps = buildResponsiveImageProps(product.imagePath, CARD_IMAGE_SIZES);
    const defaultVariant = product.variants.find((variant) => variant.id === product.defaultVariantId) ?? product.variants[0] ?? null;
    const [selectedVariantId, setSelectedVariantId] = useState<number>(defaultVariant?.id ?? product.defaultVariantId);

    const activeVariant = product.variants.find((variant) => variant.id === selectedVariantId) ?? defaultVariant;
    const displayPrice = activeVariant?.priceCop ?? product.minPriceCop;
    const displayCompareAt = activeVariant ? activeVariant.compareAtPriceCop : product.compareAtPriceCop;
    const activeStock = activeVariant ? activeVariant.availableStock : product.totalStock;
    const discountPct =
        displayCompareAt && displayCompareAt > displayPrice ? Math.round(((displayCompareAt - displayPrice) / displayCompareAt) * 100) : null;

    const categoryLabel = localizeCategoryName(product.categoryName);
    const badgeLabel = localizeBadgeText(product.badgeText);

    const specLabel = product.puffsCount
        ? `${product.puffsCount.toLocaleString('es-CO')} CALADAS`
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

    const dripVariant = (revealIndex % 3) as 0 | 1 | 2;
    const muralStyle = {
        '--poster-delay': `${(revealIndex % 3) * 80}ms`,
    } as CSSProperties;

    return (
        <RevealOnce as="article" readyWhen={imgReady} style={muralStyle} className="anim-mural-spray group relative flex flex-col">
            <MuralProductFrame variant="card" dripVariant={dripVariant} className="flex-1">
                <Link href={route('catalog.show', product.slug)} className="block">
                    <MuralProductCanvas
                        src={product.imagePath}
                        srcSet={responsiveProps.srcSet}
                        sizes={responsiveProps.sizes}
                        alt={product.name}
                        imgRef={imgRef}
                        loading={priority ? 'eager' : 'lazy'}
                        onLoad={onImgLoad}
                        onError={onImgLoad}
                        variantKey={activeVariant?.id}
                        accentHex={activeVariant?.colorHex}
                        aspectClassName="aspect-[16/11]"
                        topRightOverlay={
                            <>
                                {discountPct && (
                                    <span className="urban-stencil-tag bg-[#C8DF2D] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-[#0D0D0C] uppercase shadow-[2px_2px_0px_#0D0D0C]">
                                        -{discountPct}%
                                    </span>
                                )}
                                {badgeLabel && (
                                    <span className="urban-stencil-tag border border-[#EAE8E0]/55 bg-[#0D0D0C]/90 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-[#EAE8E0] uppercase">
                                        {badgeLabel}
                                    </span>
                                )}
                            </>
                        }
                        bottomLeftOverlay={
                            <span className="urban-stencil-tag bg-[#C8DF2D] px-3 py-0.5 text-[10px] font-bold tracking-[0.14em] text-[#0D0D0C] uppercase shadow-[2px_2px_0px_#0D0D0C]">
                                {categoryLabel}
                            </span>
                        }
                    />
                </Link>

                <div className="flex flex-1 flex-col justify-between px-3 pt-3.5 pb-3">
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
                                        variant.nicotineMg > 0 ? `${variant.flavor} · ${variant.nicotineMg}mg` : variant.colorName || variant.flavor;

                                    return (
                                        <button
                                            key={variant.id}
                                            type="button"
                                            onClick={() => setSelectedVariantId(variant.id)}
                                            className={`inline-flex cursor-pointer items-center gap-1.5 border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                                selected
                                                    ? 'border-[#C8DF2D] bg-[#C8DF2D]/15 text-[#C8DF2D]'
                                                    : 'border-white/15 bg-white/[0.03] text-[#B8B5AC] hover:border-white/40 hover:text-[#F4F2EA]'
                                            }`}
                                        >
                                            {variant.colorHex && (
                                                <span
                                                    className="h-2 w-2 shrink-0 rounded-full border border-white/25"
                                                    style={{ backgroundColor: variant.colorHex }}
                                                />
                                            )}
                                            <span>{chipLabel}</span>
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

                        <button
                            type="button"
                            disabled={adding || activeStock <= 0}
                            onClick={handleQuickAdd}
                            title={activeStock > 0 ? 'Agregar rápido al carrito' : 'Agotado'}
                            className="inline-flex cursor-pointer items-center gap-1 bg-[#C8DF2D] px-3 py-1.5 text-[10px] font-bold tracking-wider text-[#0D0D0C] uppercase disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            {activeStock > 0 ? (adding ? '...' : 'AGREGAR') : 'AGOTADO'}
                        </button>
                    </div>
                </div>
            </MuralProductFrame>
        </RevealOnce>
    );
}
