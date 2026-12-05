import { TapeStrip } from '@/components/urban/UrbanPrimitives';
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
            <div className="relative border-2 border-[#0D0D0C] bg-[#0D0D0C] p-3 shadow-[10px_10px_0px_0px_#C8DF2D]">
                <TapeStrip className="absolute -top-2 left-8 -rotate-3" />
                <TapeStrip className="absolute -top-2 right-8 rotate-3" />
                <div className={`overflow-hidden bg-[#191917] ${imgReady ? 'anim-collage-enter' : 'opacity-0'}`}>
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
                        className="aspect-[4/3] w-full object-cover contrast-125 grayscale transition-all duration-300 hover:grayscale-0"
                    />
                </div>
                <div className="mt-3 flex items-center justify-between px-1 text-xs text-[#A6A49B]">
                    <span className="font-bold tracking-widest text-[#C8DF2D] uppercase">
                        {card.brandName} · SKU {activeSku}
                    </span>
                    <span className="font-hand text-base text-[#EAE8E0]">garantía original</span>
                </div>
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
