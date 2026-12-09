import { InkStrokeBackdrop, InkTag, MuralProductCanvas, MuralProductFrame } from '@/components/urban/UrbanPrimitives';
import { buildResponsiveImageProps, PRODUCT_HERO_IMAGE_SIZES, resolveStorefrontImageSrc, useDecodedImage } from '@/lib/imagePreload';
import { Battery, Droplet, Flame, Zap } from 'lucide-react';
import { type CSSProperties, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface ProductTechSpecsProps {
    card: App.Domains.Catalog.DTOs.ProductCardData;
    galleryPaths: string[];
    coilResistance: string | null;
    activeSku?: string;
    activeVariant?: App.Domains.Catalog.DTOs.ProductVariantData;
}

const FACE_LABELS = ['Frontal', 'Lateral der.', 'Posterior', 'Lateral izq.'];
const SCRUB_STEP_PX = 48;
const CLICK_DRAG_THRESHOLD_PX = 8;

function resolveFaceLabel(index: number, total: number): string {
    if (total <= 4 && FACE_LABELS[index]) {
        return FACE_LABELS[index];
    }
    return `Vista ${index + 1}`;
}

export function ProductTechSpecs({ card, galleryPaths, coilResistance, activeSku, activeVariant }: ProductTechSpecsProps) {
    const angles = useMemo(() => {
        const seen = new Set<string>();
        const list: string[] = [];
        for (const candidate of [card.imagePath, ...galleryPaths]) {
            const trimmed = candidate?.trim();
            if (!trimmed || seen.has(trimmed)) continue;
            seen.add(trimmed);
            list.push(trimmed);
        }
        return list.length > 0 ? list : [card.imagePath];
    }, [card.imagePath, galleryPaths]);

    const hasMultiAngle = angles.length > 1;
    const [activeAngleIdx, setActiveAngleIdx] = useState(0);
    const [zoomed, setZoomed] = useState(false);
    const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

    const safeAngleIdx = activeAngleIdx < angles.length ? activeAngleIdx : 0;
    const activeSrc = angles[safeAngleIdx] ?? card.imagePath;

    const { imgRef, ready: imgReady, onLoad: onImgLoad } = useDecodedImage(activeSrc, PRODUCT_HERO_IMAGE_SIZES);
    const responsiveProps = buildResponsiveImageProps(activeSrc, PRODUCT_HERO_IMAGE_SIZES);

    const dragRef = useRef<{
        active: boolean;
        pointerId: number | null;
        startX: number;
        startIdx: number;
        movedPx: number;
    }>({
        active: false,
        pointerId: null,
        startX: 0,
        startIdx: 0,
        movedPx: 0,
    });

    useEffect(() => {
        setActiveAngleIdx(0);
        setZoomed(false);
    }, [card.id]);

    const updateZoomFocus = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = Math.max(10, Math.min(90, ((event.clientX - rect.left) / rect.width) * 100));
        const y = Math.max(10, Math.min(90, ((event.clientY - rect.top) / rect.height) * 100));
        setZoomOrigin({ x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) });
    }, []);

    const handleStagePointerDown = useCallback(
        (event: ReactPointerEvent<HTMLDivElement>) => {
            if (event.button > 0) return;
            dragRef.current = {
                active: true,
                pointerId: event.pointerId,
                startX: event.clientX,
                startIdx: safeAngleIdx,
                movedPx: 0,
            };
            if (hasMultiAngle && !zoomed) {
                event.currentTarget.setPointerCapture?.(event.pointerId);
            }
        },
        [hasMultiAngle, safeAngleIdx, zoomed],
    );

    const handleStagePointerMove = useCallback(
        (event: ReactPointerEvent<HTMLDivElement>) => {
            if (zoomed) {
                updateZoomFocus(event);
                return;
            }
            if (!hasMultiAngle || !dragRef.current.active || dragRef.current.pointerId !== event.pointerId) return;
            const dx = event.clientX - dragRef.current.startX;
            dragRef.current.movedPx = Math.max(dragRef.current.movedPx, Math.abs(dx));
            const stepDelta = Math.trunc(dx / SCRUB_STEP_PX);
            const nextIdx = (((dragRef.current.startIdx + stepDelta) % angles.length) + angles.length) % angles.length;
            setActiveAngleIdx(nextIdx);
        },
        [angles.length, hasMultiAngle, updateZoomFocus, zoomed],
    );

    const handleStagePointerEnd = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
        if (dragRef.current.pointerId !== event.pointerId) return;
        dragRef.current.active = false;
        dragRef.current.pointerId = null;
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    }, []);

    const handleStageClick = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
        if (dragRef.current.movedPx >= CLICK_DRAG_THRESHOLD_PX) {
            dragRef.current.movedPx = 0;
            return;
        }
        const rect = event.currentTarget.getBoundingClientRect();
        if (rect.width && rect.height) {
            const x = Math.max(10, Math.min(90, ((event.clientX - rect.left) / rect.width) * 100));
            const y = Math.max(10, Math.min(90, ((event.clientY - rect.top) / rect.height) * 100));
            setZoomOrigin({ x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) });
        }
        setZoomed((prev) => !prev);
    }, []);

    const deviceStyle: CSSProperties | undefined = zoomed
        ? {
              transform: 'scale(1.85)',
              transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
              transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          }
        : {
              transform: 'scale(1)',
              transformOrigin: '50% 50%',
              transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          };

    const stageCursorClass = zoomed
        ? 'cursor-zoom-out touch-none'
        : hasMultiAngle
          ? 'cursor-grab active:cursor-grabbing touch-pan-y'
          : 'cursor-zoom-in touch-pan-y';

    return (
        <div className="w-full min-w-0">
            <div className="anim-mural-spray group" data-visible="true">
                <MuralProductFrame variant="detail" dripVariant={1}>
                    <div className={imgReady ? 'anim-collage-enter' : 'opacity-0'}>
                        <MuralProductCanvas
                            src={activeSrc}
                            srcSet={responsiveProps.srcSet}
                            sizes={responsiveProps.sizes}
                            alt={hasMultiAngle ? `${card.name} — ${resolveFaceLabel(safeAngleIdx, angles.length)}` : card.name}
                            imgRef={imgRef}
                            loading="eager"
                            decoding="sync"
                            fetchPriority="high"
                            onLoad={onImgLoad}
                            onError={onImgLoad}
                            variantKey={activeVariant?.id}
                            accentHex={activeVariant?.colorHex}
                            disableHoverZoom
                            deviceStyle={deviceStyle}
                            stageClassName={stageCursorClass}
                            onStagePointerDown={handleStagePointerDown}
                            onStagePointerMove={handleStagePointerMove}
                            onStagePointerUp={handleStagePointerEnd}
                            onStagePointerCancel={handleStagePointerEnd}
                            onStageClick={handleStageClick}
                            aspectClassName="aspect-[4/3]"
                            imgClassName="sm:p-8"
                            bottomRightOverlay={
                                activeVariant && (
                                    <InkTag tone="soft">
                                        {activeVariant.colorHex && (
                                            <span
                                                className="h-2 w-2 shrink-0 rounded-full border border-[#0D0D0C]/35"
                                                style={{ backgroundColor: activeVariant.colorHex }}
                                            />
                                        )}
                                        <span>{activeVariant.flavor}</span>
                                    </InkTag>
                                )
                            }
                        />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-3 pt-3 pb-2 text-xs text-[#A6A49B]">
                        <span className="font-bold tracking-widest text-[#C8DF2D] uppercase">
                            {card.brandName} · SKU {activeSku}
                        </span>
                        <span className="font-hand text-base text-[#EAE8E0]">
                            {hasMultiAngle ? `vista ${safeAngleIdx + 1}/${angles.length} · garantía original` : 'garantía original'}
                        </span>
                    </div>
                </MuralProductFrame>
            </div>

            {hasMultiAngle && (
                <div className="no-scrollbar mt-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1" aria-label="Ángulos del producto">
                    {angles.map((anglePath, idx) => {
                        const isSelected = idx === safeAngleIdx;
                        const label = resolveFaceLabel(idx, angles.length);
                        const thumbResponsive = buildResponsiveImageProps(anglePath, '96px');
                        return (
                            <button
                                key={`${anglePath}-${idx}`}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => {
                                    setActiveAngleIdx(idx);
                                    setZoomed(false);
                                }}
                                className={`relative isolate flex w-24 shrink-0 cursor-pointer snap-start flex-col items-center p-2 transition-transform hover:-translate-y-0.5 ${
                                    isSelected ? 'text-[#0D0D0C]' : 'text-[#57564F] hover:text-[#0D0D0C]'
                                }`}
                            >
                                <InkStrokeBackdrop
                                    tone={isSelected ? 'lime' : 'paper'}
                                    strokeTone={isSelected ? 'ink' : 'soft'}
                                    variant={(idx % 3) as 0 | 1 | 2}
                                />
                                <div className="relative z-10 flex h-14 w-full items-center justify-center overflow-hidden bg-white/85 p-1">
                                    <img
                                        src={resolveStorefrontImageSrc(anglePath)}
                                        srcSet={thumbResponsive.srcSet}
                                        sizes="96px"
                                        alt={`${card.name} ${label}`}
                                        loading="lazy"
                                        decoding="async"
                                        className="h-full w-full object-contain mix-blend-multiply"
                                    />
                                </div>
                                <span className="relative z-10 mt-1 w-full truncate text-center text-[9px] font-bold tracking-wider uppercase">
                                    {label}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                    card.puffsCount ? { label: 'Caladas', value: card.puffsCount.toLocaleString('es-CO'), Icon: Flame, compact: false } : null,
                    card.batteryMah ? { label: 'Batería', value: `${card.batteryMah} mAh`, Icon: Battery, compact: false } : null,
                    card.capacityMl ? { label: 'Capacidad', value: `${card.capacityMl} ml`, Icon: Droplet, compact: false } : null,
                    coilResistance ? { label: 'Resistencia', value: coilResistance, Icon: Zap, compact: true } : null,
                ]
                    .filter((item): item is NonNullable<typeof item> => item !== null)
                    .map(({ label, value, Icon, compact }, idx) => (
                        <div key={label} className="relative isolate p-3.5">
                            <InkStrokeBackdrop tone="paper" strokeTone="ink" variant={(idx % 3) as 0 | 1 | 2} strokeWidth={1.7} />
                            <div className="relative z-10">
                                <Icon className="h-4 w-4 text-[#0D0D0C]" />
                                <p className="mt-1 text-[10px] font-bold text-[#57564F] uppercase">{label}</p>
                                <p className={compact ? 'text-sm font-bold' : 'font-display text-xl'}>{value}</p>
                            </div>
                        </div>
                    ))}
            </div>
        </div>
    );
}
