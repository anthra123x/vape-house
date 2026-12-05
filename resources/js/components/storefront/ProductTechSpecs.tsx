import { MuralProductFrame } from '@/components/urban/UrbanPrimitives';
import { buildResponsiveImageProps, PRODUCT_HERO_IMAGE_SIZES, useDecodedImage } from '@/lib/imagePreload';
import { Battery, Droplet, Flame, Zap } from 'lucide-react';

interface ProductTechSpecsProps {
    card: App.Domains.Catalog.DTOs.ProductCardData;
    coilResistance: string | null;
    activeSku?: string;
}

export function ProductTechSpecs({ card, coilResistance, activeSku }: ProductTechSpecsProps) {
    const { imgRef, ready: imgReady, onLoad: onImgLoad } = useDecodedImage(card.imagePath, PRODUCT_HERO_IMAGE_SIZES);
    const responsiveProps = buildResponsiveImageProps(card.imagePath, PRODUCT_HERO_IMAGE_SIZES);

    return (
        <div>
            <div className="anim-mural-spray group" data-visible="true">
                <MuralProductFrame variant="detail" dripVariant={1}>
                    <div className={`relative overflow-hidden bg-[#0E0E0D] ${imgReady ? 'anim-collage-enter' : 'opacity-0'}`}>
                        <img
                            ref={imgRef}
                            src={card.imagePath}
                            {...responsiveProps}
                            alt={card.name}
                            width={960}
                            height={717}
                            fetchPriority="high"
                            decoding="sync"
                            onLoad={onImgLoad}
                            onError={onImgLoad}
                            className="aspect-[4/3] w-full object-cover contrast-125 grayscale transition-[transform,filter] duration-300 ease-[var(--ease-out)] [mask-image:radial-gradient(ellipse_96%_94%_at_50%_48%,#000_72%,transparent_100%)] group-hover:scale-[1.025] group-hover:grayscale-0"
                        />
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E0E0D]/75 via-transparent to-[#0E0E0D]/20"
                        />
                    </div>
                    <div className="flex items-center justify-between border-t border-white/10 px-4 pt-3 pb-4 text-xs text-[#A6A49B]">
                        <span className="font-bold tracking-widest text-[#C8DF2D] uppercase">
                            {card.brandName} · SKU {activeSku}
                        </span>
                        <span className="font-hand text-base text-[#EAE8E0]">garantía original</span>
                    </div>
                </MuralProductFrame>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {card.puffsCount && (
                    <div className="border border-[#0D0D0C] bg-[#F4F2EA] p-3">
                        <Flame className="h-4 w-4 text-[#0D0D0C]" />
                        <p className="mt-1 text-[10px] font-bold text-[#57564F] uppercase">Puffs</p>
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
                        <p className="mt-1 text-[10px] font-bold text-[#57564F] uppercase">Coil</p>
                        <p className="text-sm font-bold">{coilResistance}</p>
                    </div>
                )}
            </div>
        </div>
    );
}
