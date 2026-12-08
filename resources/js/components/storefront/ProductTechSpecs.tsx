import { VaporPlumeCanvas } from '@/components/storefront/VaporPlumeCanvas';
import { MuralProductCanvas, MuralProductFrame } from '@/components/urban/UrbanPrimitives';
import { buildResponsiveImageProps, PRODUCT_HERO_IMAGE_SIZES, useDecodedImage } from '@/lib/imagePreload';
import { Battery, Droplet, Flame, Rotate3d, Wind, Zap } from 'lucide-react';
import { type CSSProperties, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from 'react';

interface ProductTechSpecsProps {
    card: App.Domains.Catalog.DTOs.ProductCardData;
    coilResistance: string | null;
    activeSku?: string;
    activeVariant?: App.Domains.Catalog.DTOs.ProductVariantData;
}

interface StageAnchor {
    supportsPuff: boolean;
    nozzleX: number;
    nozzleY: number;
    ledX: number;
    ledY: number;
}

const STAGE_ANCHOR_BY_TYPE: Record<App.Domains.Shared.Enums.ProductType, StageAnchor> = {
    disposable: { supportsPuff: true, nozzleX: 0.46, nozzleY: 0.16, ledX: 0.51, ledY: 0.62 },
    pod_system: { supportsPuff: true, nozzleX: 0.5, nozzleY: 0.12, ledX: 0.48, ledY: 0.58 },
    e_liquid: { supportsPuff: false, nozzleX: 0.5, nozzleY: 0.18, ledX: 0.5, ledY: 0.6 },
    accessory: { supportsPuff: false, nozzleX: 0.5, nozzleY: 0.18, ledX: 0.5, ledY: 0.6 },
};

const clampAngle = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export function ProductTechSpecs({ card, coilResistance, activeSku, activeVariant }: ProductTechSpecsProps) {
    const { imgRef, ready: imgReady, onLoad: onImgLoad } = useDecodedImage(card.imagePath, PRODUCT_HERO_IMAGE_SIZES);
    const responsiveProps = buildResponsiveImageProps(card.imagePath, PRODUCT_HERO_IMAGE_SIZES);
    const anchor = STAGE_ANCHOR_BY_TYPE[card.productType] ?? STAGE_ANCHOR_BY_TYPE.disposable;

    const stageRef = useRef<HTMLDivElement | null>(null);
    const dragRef = useRef<{ active: boolean; pointerId: number | null; startX: number; startY: number; baseRx: number; baseRy: number }>({
        active: false,
        pointerId: null,
        startX: 0,
        startY: 0,
        baseRx: 0,
        baseRy: 0,
    });
    const pressTimerRef = useRef<number | null>(null);
    const pressStartedAtRef = useRef<number>(0);
    const puffPressedRef = useRef<boolean>(false);
    const usedPointerForClickRef = useRef<boolean>(false);

    const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [autoOrbit, setAutoOrbit] = useState(false);
    const [inhaling, setInhaling] = useState(false);
    const [exhaleSeq, setExhaleSeq] = useState(0);

    useEffect(() => {
        return () => {
            if (pressTimerRef.current !== null) {
                window.clearTimeout(pressTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!autoOrbit || isDragging || typeof window === 'undefined') return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        let rafId = 0;
        const start = performance.now();

        const loop = (now: number) => {
            const elapsed = (now - start) / 1000;
            setTilt({
                rx: Number((Math.cos(elapsed * 1.15) * 4.5).toFixed(2)),
                ry: Number((Math.sin(elapsed * 1.6) * 18).toFixed(2)),
            });
            rafId = requestAnimationFrame(loop);
        };

        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    }, [autoOrbit, isDragging]);

    const handleStagePointerDown = useCallback(
        (event: ReactPointerEvent<HTMLDivElement>) => {
            if (event.button > 0) return;
            dragRef.current = {
                active: true,
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                baseRx: tilt.rx,
                baseRy: tilt.ry,
            };
            setIsDragging(true);
            event.currentTarget.setPointerCapture?.(event.pointerId);
        },
        [tilt.rx, tilt.ry],
    );

    const handleStagePointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
        if (!dragRef.current.active || dragRef.current.pointerId !== event.pointerId) return;
        const dx = event.clientX - dragRef.current.startX;
        const dy = event.clientY - dragRef.current.startY;
        setTilt({
            ry: clampAngle(dragRef.current.baseRy + dx * 0.24, 28),
            rx: clampAngle(dragRef.current.baseRx - dy * 0.14, 14),
        });
    }, []);

    const endDrag = useCallback(
        (event: ReactPointerEvent<HTMLDivElement>) => {
            if (!dragRef.current.active || dragRef.current.pointerId !== event.pointerId) return;
            dragRef.current.active = false;
            dragRef.current.pointerId = null;
            setIsDragging(false);
            if (!autoOrbit) {
                setTilt({ rx: 0, ry: 0 });
            }
            if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId);
            }
        },
        [autoOrbit],
    );

    const stopInhaleAndExhale = useCallback(() => {
        puffPressedRef.current = false;
        setInhaling(false);
        setExhaleSeq((n) => n + 1);
    }, []);

    const triggerDemoDraw = useCallback(() => {
        if (pressTimerRef.current !== null) {
            window.clearTimeout(pressTimerRef.current);
            pressTimerRef.current = null;
        }
        puffPressedRef.current = true;
        setInhaling(true);
        pressTimerRef.current = window.setTimeout(() => {
            pressTimerRef.current = null;
            stopInhaleAndExhale();
        }, 1050);
    }, [stopInhaleAndExhale]);

    const handlePuffPointerDown = useCallback(() => {
        if (pressTimerRef.current !== null) {
            window.clearTimeout(pressTimerRef.current);
            pressTimerRef.current = null;
        }
        usedPointerForClickRef.current = true;
        puffPressedRef.current = true;
        pressStartedAtRef.current = Date.now();
        setInhaling(true);
    }, []);

    const handlePuffPointerRelease = useCallback(() => {
        if (!puffPressedRef.current) return;
        puffPressedRef.current = false;
        const heldMs = Date.now() - pressStartedAtRef.current;
        if (heldMs < 320) {
            const remaining = Math.max(400, 1050 - heldMs);
            if (pressTimerRef.current !== null) {
                window.clearTimeout(pressTimerRef.current);
            }
            pressTimerRef.current = window.setTimeout(() => {
                pressTimerRef.current = null;
                stopInhaleAndExhale();
            }, remaining);
            return;
        }
        stopInhaleAndExhale();
    }, [stopInhaleAndExhale]);

    const toggleAutoOrbit = useCallback(() => {
        setAutoOrbit((prev) => {
            const next = !prev;
            if (!next) {
                setTilt({ rx: 0, ry: 0 });
            }
            return next;
        });
    }, []);

    const activeAccentHex = activeVariant?.colorHex ?? '#C8DF2D';
    const inhaleScale = inhaling ? 1.015 : 1;

    const deviceStyle: CSSProperties = {
        transform: `perspective(1100px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${inhaleScale})`,
        transition: isDragging || autoOrbit ? 'transform 80ms linear' : 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)',
    };

    const floorShadowStyle: CSSProperties = {
        transform: `translateX(${-tilt.ry * 1.15}px) scaleX(${(1 - Math.abs(tilt.ry) * 0.008).toFixed(3)})`,
    };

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
                            variantKey={activeVariant?.id}
                            accentHex={activeVariant?.colorHex}
                            disableHoverZoom
                            stageRef={stageRef}
                            stageClassName="cursor-grab active:cursor-grabbing touch-pan-y"
                            onStagePointerDown={handleStagePointerDown}
                            onStagePointerMove={handleStagePointerMove}
                            onStagePointerUp={endDrag}
                            onStagePointerCancel={endDrag}
                            deviceStyle={deviceStyle}
                            floorShadowStyle={floorShadowStyle}
                            aspectClassName="aspect-[4/3]"
                            imgClassName="sm:p-8"
                            topRightOverlay={
                                <span className="border border-[#0D0D0C]/15 bg-[#F4F2EA]/95 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#43423C] uppercase select-none">
                                    {isDragging || autoOrbit ? `3D ${Math.round(tilt.ry)}°` : 'Arrastra 3D'}
                                </span>
                            }
                            bottomRightOverlay={
                                activeVariant && (
                                    <span className="inline-flex items-center gap-1.5 border border-[#0D0D0C]/15 bg-[#F4F2EA]/95 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#0D0D0C] uppercase">
                                        {activeVariant.colorHex && (
                                            <span
                                                className="h-2 w-2 shrink-0 rounded-full border border-[#0D0D0C]/35"
                                                style={{ backgroundColor: activeVariant.colorHex }}
                                            />
                                        )}
                                        <span>{activeVariant.flavor}</span>
                                    </span>
                                )
                            }
                            deviceOverlay={
                                anchor.supportsPuff ? (
                                    <>
                                        <VaporPlumeCanvas
                                            inhaling={inhaling}
                                            exhaleSeq={exhaleSeq}
                                            nozzleXRatio={anchor.nozzleX}
                                            nozzleYRatio={anchor.nozzleY}
                                            accentHex={activeVariant?.colorHex}
                                        />
                                        {inhaling && (
                                            <span
                                                aria-hidden="true"
                                                className="vaper-led-active pointer-events-none absolute z-30 h-3.5 w-3.5 rounded-full blur-[2px]"
                                                style={{
                                                    left: `${anchor.ledX * 100}%`,
                                                    top: `${anchor.ledY * 100}%`,
                                                    backgroundColor: activeAccentHex,
                                                    boxShadow: `0 0 14px 4px ${activeAccentHex}`,
                                                }}
                                            />
                                        )}
                                    </>
                                ) : undefined
                            }
                        />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-3 pt-3 pb-2 text-xs text-[#A6A49B]">
                        <span className="font-bold tracking-widest text-[#C8DF2D] uppercase">
                            {card.brandName} · SKU {activeSku}
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                aria-pressed={autoOrbit}
                                onClick={toggleAutoOrbit}
                                className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase transition-colors ${
                                    autoOrbit
                                        ? 'border-[#C8DF2D] bg-[#C8DF2D] text-[#0D0D0C]'
                                        : 'border-white/20 bg-white/[0.04] text-[#EAE8E0] hover:border-[#C8DF2D]/60 hover:text-[#C8DF2D]'
                                }`}
                            >
                                <Rotate3d className="h-3.5 w-3.5" />
                                <span>{autoOrbit ? 'VISTA 3D ON' : 'VISTA 3D'}</span>
                            </button>

                            {anchor.supportsPuff && (
                                <button
                                    type="button"
                                    aria-pressed={inhaling}
                                    onPointerDown={handlePuffPointerDown}
                                    onPointerUp={handlePuffPointerRelease}
                                    onPointerLeave={handlePuffPointerRelease}
                                    onPointerCancel={handlePuffPointerRelease}
                                    onClick={() => {
                                        if (usedPointerForClickRef.current) {
                                            usedPointerForClickRef.current = false;
                                            return;
                                        }
                                        triggerDemoDraw();
                                    }}
                                    className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase transition-colors select-none ${
                                        inhaling
                                            ? 'border-[#C8DF2D] bg-[#C8DF2D] text-[#0D0D0C]'
                                            : 'border-[#C8DF2D]/50 bg-[#C8DF2D]/12 text-[#C8DF2D] hover:bg-[#C8DF2D] hover:text-[#0D0D0C]'
                                    }`}
                                >
                                    <Wind className="h-3.5 w-3.5" />
                                    <span>{inhaling ? 'INHALANDO...' : 'SIMULAR CALADA'}</span>
                                </button>
                            )}
                        </div>
                    </div>
                </MuralProductFrame>
            </div>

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
