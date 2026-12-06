import { MuralProductCanvas, MuralProductFrame } from '@/components/urban/UrbanPrimitives';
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
                    <div className={imgReady ? 'anim-collage-enter' : 'opacity-0'}>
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
                            aspectClassName="aspect-[4/3]"
                            imgClassName="group-hover:scale-[1.025]"
                        />
                    </div>
                    <div className="flex items-center justify-between border-t border-white/10 px-3 pt-3 pb-2 text-xs text-[#A6A49B]">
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
