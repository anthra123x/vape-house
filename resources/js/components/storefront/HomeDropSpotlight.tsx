import { RevealOnce } from '@/components/urban/RevealOnce';
import { BrushButton, InkDivider, InkStrokeBackdrop, InkTag, MuralProductCanvas, MuralProductFrame } from '@/components/urban/UrbanPrimitives';
import { buildResponsiveImageProps, SPOTLIGHT_IMAGE_SIZES, useDecodedImage } from '@/lib/imagePreload';
import { formatCop } from '@/lib/money';
import { ensureCsrfCookie } from '@/lib/storefrontContext';
import { localizeBadgeText, localizeCategoryName } from '@/lib/storefrontLabels';
import { Link, router } from '@inertiajs/react';
import { ArrowUpRight, Check } from 'lucide-react';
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
    const compareAtCop = activeVariant ? activeVariant.compareAtPriceCop : product.compareAtPriceCop;
    const stock = activeVariant ? activeVariant.availableStock : product.totalStock;
    const discountPct = compareAtCop && compareAtCop > priceCop ? Math.round(((compareAtCop - priceCop) / compareAtCop) * 100) : null;

    const categoryLabel = localizeCategoryName(product.categoryName);
    const badgeLabel = localizeBadgeText(product.badgeText);

    const specs = [
        product.puffsCount ? `${product.puffsCount.toLocaleString('es-CO')} CALADAS` : null,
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
        <RevealOnce as="div" readyWhen={imgReady} className="anim-mural-spray">
            <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
                {/* Left Wall-Painted Mural Showcase */}
                <div className="relative lg:col-span-6">
                    <MuralProductFrame variant="spotlight" dripVariant={0} className="h-full">
                        <Link href={route('catalog.show', product.slug)} className="group block h-full">
                            <MuralProductCanvas
                                src={product.imagePath}
                                srcSet={responsiveProps.srcSet}
                                sizes={responsiveProps.sizes}
                                alt={product.name}
                                imgRef={imgRef}
                                onLoad={onImgLoad}
                                onError={onImgLoad}
                                variantKey={activeVariant?.id}
                                accentHex={activeVariant?.colorHex}
                                aspectClassName="aspect-[4/3] h-full min-h-[280px] lg:min-h-[370px]"
                                topRightOverlay={
                                    <>
                                        {discountPct && (
                                            <span className="urban-stencil-tag bg-[#C8DF2D] px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#0D0D0C] uppercase shadow-[2px_2px_0px_#0D0D0C]">
                                                AHORRA {discountPct}%
                                            </span>
                                        )}
                                        {badgeLabel && (
                                            <span className="urban-stencil-tag border border-[#EAE8E0]/55 bg-[#0D0D0C]/90 px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-[#EAE8E0] uppercase">
                                                {badgeLabel}
                                            </span>
                                        )}
                                    </>
                                }
                                bottomLeftOverlay={<InkTag tone="lime">DESTACADO · {categoryLabel}</InkTag>}
                                bottomRightOverlay={
                                    activeVariant && (
                                        <InkTag tone="soft">
                                            {activeVariant.colorHex && (
                                                <span
                                                    className="h-2 w-2 shrink-0 rounded-full border border-[#0D0D0C]/30"
                                                    style={{ backgroundColor: activeVariant.colorHex }}
                                                />
                                            )}
                                            <span className="max-w-[140px] truncate">{activeVariant.flavor}</span>
                                        </InkTag>
                                    )
                                }
                            />
                        </Link>
                    </MuralProductFrame>
                </div>

                {/* Right Spec & Flavor Selection Sheet */}
                <div className="mural-spec-sheet flex flex-col justify-between bg-transparent px-1 py-2 text-[#0D0D0C] sm:px-4 sm:py-4 lg:col-span-6">
                    <div>
                        <InkDivider tone="soft" className="mb-5" />
                        <p className="text-[11px] font-bold tracking-[0.18em] text-[#57564F] uppercase">
                            {product.brandName} · {categoryLabel}
                        </p>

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
                                    <InkTag key={spec} tone="paper">
                                        {spec}
                                    </InkTag>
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
                                    {product.variants.map((variant, idx) => {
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
                                                className="anim-press relative isolate inline-flex min-h-[40px] cursor-pointer items-center gap-2 px-3.5 py-1.5 text-xs font-bold text-[#0D0D0C] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                <InkStrokeBackdrop
                                                    tone={isSelected ? 'lime' : 'paper-alt'}
                                                    strokeTone={isSelected ? 'ink' : 'soft'}
                                                    variant={(idx % 3) as 0 | 1 | 2}
                                                />
                                                {variant.colorHex && (
                                                    <span
                                                        className="relative z-10 h-2.5 w-2.5 shrink-0 rounded-full border border-[#0D0D0C]/40"
                                                        style={{ backgroundColor: variant.colorHex }}
                                                    />
                                                )}
                                                <span className="relative z-10">{label}</span>
                                                {isSelected && <Check className="relative z-10 h-3.5 w-3.5" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="mt-7 pt-2">
                        <InkDivider tone="soft" className="mb-5" />
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                            <div>
                                <div className="flex items-baseline gap-2.5">
                                    <span className="font-display text-4xl leading-none tracking-tight text-[#0D0D0C]">
                                        {formatCop(priceCop, false)}
                                    </span>
                                    <span className="text-xs font-bold tracking-wider text-[#57564F] uppercase">COP</span>
                                </div>
                                {compareAtCop && compareAtCop > priceCop && (
                                    <p className="mt-1 text-xs text-[#6B6961] line-through">{formatCop(compareAtCop)}</p>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <BrushButton type="button" disabled={adding || stock <= 0} onClick={handleAddSpotlight} className="w-full sm:w-auto">
                                    {stock > 0 ? (adding ? 'AGREGANDO...' : 'AGREGAR AL CARRITO') : 'AGOTADO'}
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
                        <InkDivider tone="soft" className="mt-5" />
                    </div>
                </div>
            </div>
        </RevealOnce>
    );
}
