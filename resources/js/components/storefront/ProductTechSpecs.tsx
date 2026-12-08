import { MuralProductCanvas, MuralProductFrame } from '@/components/urban/UrbanPrimitives';
import { buildResponsiveImageProps, PRODUCT_HERO_IMAGE_SIZES, useDecodedImage } from '@/lib/imagePreload';
import { type CameraPresetKey, type VapeModelBuildSpec } from '@/lib/vapeGeometry3d';
import { Battery, Droplet, Flame, Zap } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';

const LazyVapeModelViewer3D = lazy(() =>
    import('@/components/storefront/VapeModelViewer3D').then((m) => ({
        default: m.VapeModelViewer3D,
    })),
);

interface ProductTechSpecsProps {
    card: App.Domains.Catalog.DTOs.ProductCardData;
    galleryPaths: string[];
    coilResistance: string | null;
    activeSku?: string;
    activeVariant?: App.Domains.Catalog.DTOs.ProductVariantData;
}

interface AngleChip {
    key: CameraPresetKey;
    label: string;
}

function resolveInspectionAngles(productType: App.Domains.Shared.Enums.ProductType): AngleChip[] {
    const topLabel = productType === 'e_liquid' ? 'Tapa' : 'Boquilla';
    const bottomLabel = productType === 'e_liquid' ? 'Base' : productType === 'accessory' ? 'Contactos' : 'Base · USB-C';

    return [
        { key: 'hero', label: '3/4' },
        { key: 'front', label: 'Frontal' },
        { key: 'right', label: 'Lateral der.' },
        { key: 'back', label: 'Posterior' },
        { key: 'left', label: 'Lateral izq.' },
        { key: 'top', label: topLabel },
        { key: 'bottom', label: bottomLabel },
    ];
}

export function ProductTechSpecs({ card, galleryPaths, coilResistance, activeSku, activeVariant }: ProductTechSpecsProps) {
    const { imgRef, ready: imgReady, onLoad: onImgLoad } = useDecodedImage(card.imagePath, PRODUCT_HERO_IMAGE_SIZES);
    const responsiveProps = buildResponsiveImageProps(card.imagePath, PRODUCT_HERO_IMAGE_SIZES);

    const [isClient, setIsClient] = useState(false);
    const [viewerReady, setViewerReady] = useState(false);
    const [viewerFailed, setViewerFailed] = useState(false);
    const [activePreset, setActivePreset] = useState<CameraPresetKey>('hero');
    const [presetNonce, setPresetNonce] = useState(0);

    useEffect(() => {
        setIsClient(true);
    }, []);

    useEffect(() => {
        setActivePreset('hero');
        setPresetNonce((n) => n + 1);
    }, [card.id]);

    const photoFaces = useMemo(() => galleryPaths.filter((path) => path && !/\.(glb|gltf)(\?.*)?$/i.test(path)), [galleryPaths]);

    const modelUrl = useMemo(() => galleryPaths.find((path) => /\.(glb|gltf)(\?.*)?$/i.test(path)) ?? null, [galleryPaths]);

    const modelSpec: VapeModelBuildSpec = useMemo(
        () => ({
            productType: card.productType,
            name: card.name,
            brandName: card.brandName,
            flavor: activeVariant?.flavor ?? card.name,
            nicotineMg: activeVariant?.nicotineMg ?? null,
            puffsCount: card.puffsCount,
            batteryMah: card.batteryMah,
            capacityMl: card.capacityMl,
            coilResistance,
            accentHex: activeVariant?.colorHex ?? null,
            galleryPaths: photoFaces.length > 0 ? photoFaces : [card.imagePath],
        }),
        [
            card.productType,
            card.name,
            card.brandName,
            card.puffsCount,
            card.batteryMah,
            card.capacityMl,
            card.imagePath,
            coilResistance,
            activeVariant?.flavor,
            activeVariant?.nicotineMg,
            activeVariant?.colorHex,
            photoFaces,
        ],
    );

    const angles = useMemo(() => resolveInspectionAngles(card.productType), [card.productType]);

    return (
        <div className="w-full min-w-0">
            <div className="anim-mural-spray group" data-visible="true">
                <MuralProductFrame variant="detail" dripVariant={1}>
                    <div className="relative">
                        {/* Fast SSR/LCP fallback studio packshot; fades out cleanly once WebGL stage mounts */}
                        <div
                            className={`transition-opacity duration-300 ${
                                viewerReady && !viewerFailed
                                    ? 'pointer-events-none opacity-0'
                                    : imgReady
                                      ? 'anim-collage-enter opacity-100'
                                      : 'opacity-0'
                            }`}
                        >
                            <MuralProductCanvas
                                src={card.imagePath}
                                srcSet={responsiveProps.srcSet}
                                sizes={responsiveProps.sizes}
                                alt={card.name}
                                imgRef={imgRef}
                                loading="eager"
                                decoding="sync"
                                fetchPriority="high"
                                onLoad={onImgLoad}
                                onError={onImgLoad}
                                variantKey={activeVariant?.id}
                                accentHex={activeVariant?.colorHex}
                                disableHoverZoom
                                aspectClassName="aspect-[4/3]"
                                imgClassName="sm:p-8"
                            />
                        </div>

                        {/* Interactive 360° WebGL PBR stage */}
                        {isClient && !viewerFailed && (
                            <div className="urban-product-stage absolute inset-0 z-10 overflow-hidden">
                                {activeVariant?.colorHex && (
                                    <div
                                        aria-hidden="true"
                                        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-500"
                                        style={{
                                            background: `radial-gradient(closest-side at 50% 48%, ${activeVariant.colorHex}24, transparent 74%)`,
                                        }}
                                    />
                                )}
                                <div className="relative z-10 h-full w-full">
                                    <Suspense fallback={null}>
                                        <LazyVapeModelViewer3D
                                            spec={modelSpec}
                                            activePreset={activePreset}
                                            presetNonce={presetNonce}
                                            modelUrl={modelUrl}
                                            onReady={() => setViewerReady(true)}
                                            onFallback={() => setViewerFailed(true)}
                                        />
                                    </Suspense>
                                </div>
                                {activeVariant && (
                                    <span className="pointer-events-none absolute right-3 bottom-3 z-20 inline-flex items-center gap-1.5 border border-[#0D0D0C]/15 bg-[#F4F2EA]/95 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#0D0D0C] uppercase">
                                        {activeVariant.colorHex && (
                                            <span
                                                className="h-2 w-2 shrink-0 rounded-full border border-[#0D0D0C]/35"
                                                style={{ backgroundColor: activeVariant.colorHex }}
                                            />
                                        )}
                                        <span>{activeVariant.flavor}</span>
                                    </span>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-3 pt-3 pb-2 text-xs text-[#A6A49B]">
                        <span className="font-bold tracking-widest text-[#C8DF2D] uppercase">
                            {card.brandName} · SKU {activeSku}
                        </span>
                        <span className="font-hand text-base text-[#EAE8E0]">garantía original</span>
                    </div>
                </MuralProductFrame>
            </div>

            {/* Clean angle presets strip below frame for effortless touch/mouse inspection of every detail */}
            {!viewerFailed && (
                <div
                    className="no-scrollbar mt-4 flex snap-x snap-mandatory gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible"
                    aria-label="Vistas del equipo 3D"
                >
                    {angles.map((angle) => {
                        const isSelected = activePreset === angle.key;
                        return (
                            <button
                                key={angle.key}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => {
                                    setActivePreset(angle.key);
                                    setPresetNonce((n) => n + 1);
                                }}
                                className={`inline-flex min-h-[36px] shrink-0 cursor-pointer snap-start items-center border-2 px-2.5 py-1.5 text-[10px] font-bold tracking-wider uppercase transition-colors ${
                                    isSelected
                                        ? 'border-[#0D0D0C] bg-[#C8DF2D] text-[#0D0D0C]'
                                        : 'border-[#0D0D0C]/25 bg-[#F7F6F1] text-[#57564F] hover:border-[#0D0D0C] hover:text-[#0D0D0C]'
                                }`}
                            >
                                {angle.label}
                            </button>
                        );
                    })}
                </div>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {card.puffsCount && (
                    <div className="border border-[#0D0D0C] bg-[#F4F2EA] p-3">
                        <Flame className="h-4 w-4 text-[#0D0D0C]" />
                        <p className="mt-1 text-[10px] font-bold text-[#57564F] uppercase">Caladas</p>
                        <p className="font-display text-xl">{card.puffsCount.toLocaleString('es-CO')}</p>
                    </div>
                )}
                {card.batteryMah && (
                    <div className="border border-[#0D0D0C] bg-[#F4F2EA] p-3">
                        <Battery className="h-4 w-4 text-[#0D0D0C]" />
                        <p className="mt-1 text-[10px] font-bold text-[#57564F] uppercase">Batería</p>
                        <p className="font-display text-xl">{card.batteryMah} mAh</p>
                    </div>
                )}
                {card.capacityMl && (
                    <div className="border border-[#0D0D0C] bg-[#F4F2EA] p-3">
                        <Droplet className="h-4 w-4 text-[#0D0D0C]" />
                        <p className="mt-1 text-[10px] font-bold text-[#57564F] uppercase">Capacidad</p>
                        <p className="font-display text-xl">{card.capacityMl} ml</p>
                    </div>
                )}
                {coilResistance && (
                    <div className="border border-[#0D0D0C] bg-[#F4F2EA] p-3">
                        <Zap className="h-4 w-4 text-[#0D0D0C]" />
                        <p className="mt-1 text-[10px] font-bold text-[#57564F] uppercase">Resistencia</p>
                        <p className="text-sm font-bold">{coilResistance}</p>
                    </div>
                )}
            </div>
        </div>
    );
}
