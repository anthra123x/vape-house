import { resolveStorefrontImageSrc } from '@/lib/imagePreload';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import {
    useEffect,
    useRef,
    type ButtonHTMLAttributes,
    type CSSProperties,
    type MouseEventHandler,
    type PointerEventHandler,
    type ReactNode,
    type RefObject,
} from 'react';

export function TornEdgeDivider({ fill = '#0E0E0D', flip = false, className }: { fill?: string; flip?: boolean; className?: string }) {
    return (
        <div
            aria-hidden="true"
            className={cn('pointer-events-none w-full overflow-hidden leading-none select-none', flip && 'rotate-180', className)}
        >
            <svg viewBox="0 0 1440 64" preserveAspectRatio="none" className="block h-7 w-full md:h-11">
                <path
                    fill={fill}
                    d="M0,64 L0,34 L5,27 L12,33 L17,26 L24,27 L34,29 L38,35 L48,30 L57,27 L66,35 L70,33 L80,26 L89,31 L93,32 L98,34 L108,27 L117,25 L125,31 L130,30 L137,25 L144,30 L148,22 L156,23 L165,25 L176,28 L184,30 L194,26 L200,19 L205,24 L215,29 L226,28 L230,37 L238,31 L246,27 L254,34 L259,33 L266,25 L270,30 L275,34 L283,27 L288,25 L293,36 L299,27 L305,28 L315,37 L322,34 L331,32 L336,22 L343,38 L347,31 L356,30 L367,40 L378,33 L388,32 L398,36 L402,39 L407,33 L412,35 L423,34 L434,36 L445,43 L450,35 L454,45 L461,36 L468,44 L474,39 L482,45 L490,39 L501,36 L505,41 L514,35 L520,35 L526,42 L536,35 L543,33 L552,44 L561,36 L569,38 L574,33 L579,34 L587,34 L592,42 L598,37 L606,39 L610,39 L615,35 L620,40 L628,38 L635,39 L646,34 L650,32 L658,31 L664,38 L675,37 L679,32 L685,36 L691,33 L695,40 L702,38 L712,41 L719,40 L725,44 L734,39 L741,33 L746,34 L753,40 L761,40 L768,31 L777,39 L786,38 L795,50 L801,38 L805,33 L814,37 L819,36 L827,32 L834,39 L843,39 L848,40 L856,40 L864,38 L874,40 L882,37 L890,35 L899,37 L906,38 L912,39 L921,33 L928,39 L935,41 L940,36 L947,38 L957,33 L961,40 L966,38 L977,30 L982,34 L991,39 L1001,37 L1007,35 L1015,35 L1023,35 L1030,25 L1038,29 L1043,26 L1049,31 L1060,28 L1070,28 L1074,33 L1084,28 L1092,31 L1102,28 L1109,27 L1120,22 L1130,29 L1136,32 L1146,27 L1151,27 L1155,24 L1166,24 L1176,24 L1186,15 L1190,32 L1195,30 L1199,32 L1203,28 L1214,29 L1221,27 L1230,24 L1235,31 L1243,21 L1253,28 L1258,30 L1265,25 L1270,33 L1274,28 L1283,26 L1287,34 L1292,30 L1303,34 L1311,33 L1322,32 L1330,31 L1335,30 L1346,34 L1355,28 L1361,34 L1369,32 L1377,35 L1384,30 L1395,35 L1406,36 L1410,30 L1417,32 L1428,35 L1437,33 L1440,26 L1440,64 Z"
                />
                {/* Fine dry-brush bristle flecks along top edge of roller paint */}
                <path
                    fill={fill}
                    opacity="0.72"
                    d="M142,16 L154,14 L151,18 Z M196,12 L207,10 L204,14 Z M330,15 L344,12 L341,17 Z M763,23 L774,21 L770,25 Z M1024,18 L1038,16 L1035,20 Z M1179,9 L1194,7 L1189,12 Z M1238,14 L1250,12 L1246,16 Z"
                />
            </svg>
        </div>
    );
}

export function LimeHighlight({
    children,
    className,
    animate = false,
    blendMultiply = true,
}: {
    children: ReactNode;
    className?: string;
    animate?: boolean;
    blendMultiply?: boolean;
}) {
    return (
        <span className={cn('relative isolate inline-block px-3 py-0.5', blendMultiply && 'wall-ink', className)}>
            <svg
                viewBox="0 0 320 72"
                preserveAspectRatio="none"
                aria-hidden="true"
                className={cn(
                    'pointer-events-none absolute -inset-x-2 -inset-y-1 z-0 h-[calc(100%+0.5rem)] w-[calc(100%+1rem)] -rotate-[0.9deg]',
                    animate && 'anim-brush-wipe',
                )}
            >
                <path
                    fill="#C8DF2D"
                    opacity="0.96"
                    d="M8,16 L36,9 L72,12 L118,5 L168,9 L224,4 L276,8 L309,13 L318,22 L307,33 L316,45 L304,58 L268,64 L218,60 L165,67 L112,62 L61,66 L22,60 L4,51 L13,38 L3,26 Z"
                />
                <path fill="#C8DF2D" opacity="0.6" d="M2,11 L16,7 L12,13 Z M308,59 L319,56 L315,63 Z M312,11 L320,10 L317,15 Z" />
            </svg>
            <span className="relative z-10 text-[#0D0D0C]">{children}</span>
        </span>
    );
}

export function AcidAsterisk({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 48 48" className={cn('inline-block h-10 w-10 text-[#C8DF2D]', className)} fill="none" aria-hidden="true">
            <path d="M23.5 3.5L24.5 44.5M6 14.5L42 33.5M41.5 13.5L6.5 34.5" stroke="currentColor" strokeWidth="5.8" strokeLinecap="round" />
        </svg>
    );
}

export function ScribbleArrow({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 92 46" className={cn('h-9 w-[4.5rem] text-[#EAE8E0]', className)} fill="none" aria-hidden="true">
            <path
                d="M4 30C17 30 27 14 20 9C15 5.5 9 14 16 20C27 29 53 23 84 18M84 18L72 11M84 18L74 28"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

export function WallInkCoil({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 96 64" className={cn('pointer-events-none h-14 w-20 text-[#0D0D0C]/80', className)} fill="none" aria-hidden="true">
            <path
                d="M8 52C20 44 26 24 19 20C13 17 11 29 21 34C32 39 45 20 38 14C32 10 29 22 39 27C52 33 70 22 86 10"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
            />
        </svg>
    );
}

export function HandUnderline({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 180 18" className={cn('block h-3.5 w-full text-[#C8DF2D]', className)} fill="none" aria-hidden="true">
            <path d="M2 11C42 4 128 3 177 9" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
            <path d="M18 14C70 10 132 10 168 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
        </svg>
    );
}

export function TapeStrip({ className, stripClassName }: { className?: string; stripClassName?: string }) {
    return (
        <span aria-hidden="true" className={cn('pointer-events-none block h-4 w-14', className)}>
            <span className={cn('urban-tape-edge block h-full w-full bg-[#C8DF2D]/90 opacity-95', stripClassName)} />
        </span>
    );
}

interface BrushButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'dark' | 'lime';
    arrow?: boolean;
    children: ReactNode;
}

function BrushStrokeBackdrop({ variant }: { variant: 'dark' | 'lime' }) {
    return (
        <svg viewBox="0 0 260 56" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 h-full w-full">
            <path
                fill={variant === 'dark' ? '#0D0D0C' : '#C8DF2D'}
                opacity="0.96"
                d="M7,9 L38,3 L86,6 L142,1 L198,5 L247,3 L257,10 L252,24 L259,39 L248,50 L205,54 L152,51 L94,55 L34,51 L5,48 L1,33 L6,18 Z"
            />
            <path fill={variant === 'dark' ? '#0D0D0C' : '#C8DF2D'} opacity="0.55" d="M0,13 L10,9 L7,15 Z M251,48 L260,46 L256,52 Z" />
        </svg>
    );
}

export function BrushButton({ variant = 'dark', arrow = true, className, children, ...props }: BrushButtonProps) {
    return (
        <button
            {...props}
            className={cn(
                'anim-press group relative isolate inline-flex cursor-pointer items-center justify-center gap-3 px-7 py-3 text-xs font-bold tracking-[0.12em] uppercase disabled:cursor-not-allowed disabled:opacity-50',
                variant === 'dark' ? 'text-[#EAE8E0]' : 'text-[#0D0D0C]',
                className,
            )}
        >
            <BrushStrokeBackdrop variant={variant} />
            <span className="relative z-10">{children}</span>
            {arrow && (
                <span
                    aria-hidden="true"
                    className={cn(
                        'relative z-10 text-base leading-none transition-transform duration-150 group-hover:translate-x-1',
                        variant === 'dark' ? 'text-[#C8DF2D]' : 'text-[#0D0D0C]',
                    )}
                >
                    →
                </span>
            )}
        </button>
    );
}

export function BrushLink({
    href,
    variant = 'dark',
    arrow = true,
    className,
    onClick,
    children,
}: {
    href: string;
    variant?: 'dark' | 'lime';
    arrow?: boolean;
    className?: string;
    onClick?: () => void;
    children: ReactNode;
}) {
    return (
        <Link
            href={href}
            onClick={onClick}
            className={cn(
                'anim-press group relative isolate inline-flex items-center justify-center gap-3 px-7 py-3 text-xs font-bold tracking-[0.12em] uppercase',
                variant === 'dark' ? 'text-[#EAE8E0]' : 'text-[#0D0D0C]',
                className,
            )}
        >
            <BrushStrokeBackdrop variant={variant} />
            <span className="relative z-10">{children}</span>
            {arrow && (
                <span
                    aria-hidden="true"
                    className={cn(
                        'relative z-10 text-base leading-none transition-transform duration-150 group-hover:translate-x-1',
                        variant === 'dark' ? 'text-[#C8DF2D]' : 'text-[#0D0D0C]',
                    )}
                >
                    →
                </span>
            )}
        </Link>
    );
}

type DripVariant = 0 | 1 | 2;
type MuralVariant = 'spotlight' | 'card' | 'detail';

interface DripClusterConfig {
    topBrushPath: string;
    dripPositionClass: string;
    dripSvg: string;
    limeUndercoatClass: string;
    splatterCornerClass: string;
    mistPosition: string;
}

const MURAL_DRIP_LAYOUTS: Record<DripVariant, DripClusterConfig> = {
    0: {
        topBrushPath: 'M4,10 L22,6 L26,10 Z M64,10 Q72,5 82,10 Z M140,10 L156,7 L160,10 Z M198,10 Q208,6 216,10 Z M290,10 L314,6 L322,10 Z',
        dripPositionClass: 'left-6',
        dripSvg:
            'M8,0 L12,0 L11.5,19 C11.5,21.5 8.5,21.5 8.5,19 Z M20,0 L23,0 L22.4,9 C22.4,10.8 20.6,10.8 20.6,9 Z M68,0 L71.5,0 L71,14 C71,16 68.5,16 68.5,14 Z',
        limeUndercoatClass: '-top-3 -left-3 h-32 w-44 -rotate-3 sm:h-36 sm:w-52',
        splatterCornerClass: '-right-2.5 -bottom-2.5',
        mistPosition: 'rotate-0',
    },
    1: {
        topBrushPath: 'M14,10 Q24,5 35,10 Z M102,10 L118,6 L124,10 Z M234,10 Q248,5 260,10 Z M324,10 L344,6 L350,10 Z',
        dripPositionClass: 'right-8',
        dripSvg:
            'M18,0 L21.5,0 L21,13 C21,15 18.5,15 18.5,13 Z M52,0 L56.5,0 L55.8,22 C55.8,24.5 52.7,24.5 52.7,22 Z M63,0 L65.5,0 L65,8 C65,9.5 63.4,9.5 63.4,8 Z',
        limeUndercoatClass: '-right-3 -bottom-3 h-28 w-40 rotate-3 sm:h-32 sm:w-44',
        splatterCornerClass: '-top-2.5 -left-2.5',
        mistPosition: 'rotate-180',
    },
    2: {
        topBrushPath: 'M8,10 L28,6 L34,10 Z M88,10 Q98,6 108,10 Z M184,10 L200,6 L208,10 Z M272,10 Q284,5 294,10 Z',
        dripPositionClass: 'left-12',
        dripSvg:
            'M10,0 L14,0 L13.4,15 C13.4,17.2 10.6,17.2 10.6,15 Z M40,0 L43,0 L42.5,10 C42.5,11.5 40.5,11.5 40.5,10 Z M78,0 L81.8,0 L81,20 C81,22.2 78.6,22.2 78.6,20 Z',
        limeUndercoatClass: '-top-3 -right-3 h-28 w-40 rotate-3 sm:h-32 sm:w-44',
        splatterCornerClass: '-bottom-2.5 -left-2.5',
        mistPosition: '-scale-x-100',
    },
};

const MURAL_PADDING_CLASS: Record<MuralVariant, string> = {
    spotlight: 'p-2.5 sm:p-3.5',
    card: 'p-2',
    detail: 'p-2.5 sm:p-3',
};

interface MuralProductFrameProps {
    variant?: MuralVariant;
    dripVariant?: DripVariant;
    className?: string;
    surfaceClassName?: string;
    children: ReactNode;
}

/**
 * Shared painted-on-wall product showcase container: renders an asymmetric acid-lime
 * spray undercoat, crisp stencil offset border, un-distorted vertical paint drips,
 * fine aerosol splatter, and concrete grain relief framing a high-contrast product stage.
 */
export function MuralProductFrame({ variant = 'card', dripVariant = 0, className, surfaceClassName, children }: MuralProductFrameProps) {
    const layout = MURAL_DRIP_LAYOUTS[dripVariant];

    return (
        <div className={cn('mural-hover-lift relative flex flex-col', className)}>
            {/* Wide soft aerosol overspray that fades completely before edge bounds */}
            <span
                aria-hidden="true"
                className={cn('mural-mist urban-mural-mist-dark pointer-events-none absolute -inset-5 z-0 sm:-inset-7', layout.mistPosition)}
            />
            <span
                aria-hidden="true"
                className={cn(
                    'mural-mist mural-lime-mist urban-mural-mist-lime pointer-events-none absolute -inset-4 z-0 sm:-inset-6',
                    layout.mistPosition,
                )}
            />

            {/* Asymmetric acid-lime painted stencil backplate peeking behind mural edge */}
            <span
                aria-hidden="true"
                className="mural-mist mural-lime-mist urban-mural-panel pointer-events-none absolute top-2 -right-1.5 -bottom-1.5 left-2 z-0 bg-[#C8DF2D]/90"
            />

            {/* Painted acid-lime roller swipe undercoat peeking organically behind corner */}
            <svg
                viewBox="0 0 120 96"
                aria-hidden="true"
                className={cn('mural-mist mural-lime-mist pointer-events-none absolute z-0', layout.limeUndercoatClass)}
            >
                <path fill="#C8DF2D" opacity="0.96" d="M8,18 L34,9 L76,12 L108,7 L115,24 L106,48 L112,74 L92,88 L56,83 L22,90 L5,72 L11,44 Z" />
                <circle cx="113" cy="14" r="2.2" fill="#C8DF2D" />
                <circle cx="6" cy="84" r="1.8" fill="#C8DF2D" />
                <circle cx="101" cy="91" r="1.4" fill="#C8DF2D" />
            </svg>

            {/* Offset painted charcoal wall shadow layer */}
            <span
                aria-hidden="true"
                className="mural-mist urban-mural-panel pointer-events-none absolute inset-x-1 top-1.5 -bottom-1.5 translate-x-1 bg-[#0D0D0C]/30"
            />

            {/* Crisp un-distorted aerosol splatter flecks in opposite corner */}
            <svg
                viewBox="0 0 44 32"
                aria-hidden="true"
                className={cn('mural-mist pointer-events-none absolute z-20 h-7 w-10', layout.splatterCornerClass)}
            >
                <circle cx="10" cy="14" r="2.4" fill="#0E0E0D" opacity="0.88" />
                <circle cx="20" cy="8" r="1.5" fill="#0E0E0D" opacity="0.75" />
                <circle cx="29" cy="20" r="2.2" fill="#C8DF2D" opacity="0.96" />
                <circle cx="36" cy="11" r="1.3" fill="#0E0E0D" opacity="0.65" />
                <circle cx="15" cy="24" r="1.2" fill="#0E0E0D" opacity="0.58" />
            </svg>

            {/* Top subtle dry-brush speckle line along painted upper edge */}
            <svg
                viewBox="0 0 360 10"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="mural-mist pointer-events-none absolute inset-x-2 -top-1.5 z-20 h-2.5 w-[calc(100%-1rem)]"
            >
                <path fill="#0E0E0D" opacity="0.86" d={layout.topBrushPath} />
            </svg>

            {/* Main charcoal painted wall zone */}
            <div
                className={cn(
                    'mural-paint urban-mural-panel urban-grain-dark relative z-10 flex flex-1 flex-col overflow-hidden border border-[#EAE8E0]/15 text-[#EAE8E0]',
                    MURAL_PADDING_CLASS[variant],
                    surfaceClassName,
                )}
            >
                {/* Hand-brushed stencil corner marks */}
                <svg viewBox="0 0 18 18" aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1.5 z-20 h-3.5 w-3.5 text-[#C8DF2D]">
                    <path d="M2,15 Q1.5,6 2.5,2.2 Q8,1.5 16,2.8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
                <svg
                    viewBox="0 0 18 18"
                    aria-hidden="true"
                    className="pointer-events-none absolute right-1.5 bottom-1.5 z-20 h-3.5 w-3.5 text-[#C8DF2D]/70"
                >
                    <path d="M16,3 Q16.5,11 15.2,15.5 Q9,16.5 2,15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>

                <div className="relative z-10 flex flex-1 flex-col">{children}</div>
            </div>

            {/* Un-stretched pixel-crisp paint drips trailing onto concrete wall */}
            <svg
                viewBox="0 0 96 28"
                aria-hidden="true"
                className={cn('mural-drips pointer-events-none absolute -bottom-6 z-20 h-7 w-24', layout.dripPositionClass)}
            >
                <path fill="#0E0E0D" opacity="0.94" d={layout.dripSvg} />
                <circle cx="10" cy="24.5" r="1.4" fill="#0E0E0D" opacity="0.72" />
                <circle cx="54.2" cy="26" r="1.3" fill="#C8DF2D" opacity="0.95" />
            </svg>
        </div>
    );
}

interface MuralProductCanvasProps {
    src: string;
    srcSet?: string;
    sizes?: string;
    alt: string;
    imgRef?: RefObject<HTMLImageElement | null>;
    loading?: 'eager' | 'lazy';
    decoding?: 'sync' | 'async';
    fetchPriority?: 'high' | 'low' | 'auto';
    onLoad?: () => void;
    onError?: () => void;
    aspectClassName?: string;
    imgClassName?: string;
    stageClassName?: string;
    topRightOverlay?: ReactNode;
    bottomLeftOverlay?: ReactNode;
    bottomRightOverlay?: ReactNode;
    variantKey?: string | number;
    accentHex?: string | null;
    disableHoverZoom?: boolean;
    deviceStyle?: CSSProperties;
    onStagePointerDown?: PointerEventHandler<HTMLDivElement>;
    onStagePointerMove?: PointerEventHandler<HTMLDivElement>;
    onStagePointerUp?: PointerEventHandler<HTMLDivElement>;
    onStagePointerCancel?: PointerEventHandler<HTMLDivElement>;
    onStageClick?: MouseEventHandler<HTMLDivElement>;
    style?: CSSProperties;
}

/**
 * Clean light-studio product gallery stage inside MuralProductFrame: isolates pure-white
 * packshot photography via mix-blend-multiply over a warm off-white surface, animating only
 * the device layer cleanly on flavor swaps or zoom/angle inspection.
 */
export function MuralProductCanvas({
    src,
    srcSet,
    sizes,
    alt,
    imgRef,
    loading = 'lazy',
    decoding = 'async',
    fetchPriority,
    onLoad,
    onError,
    aspectClassName = 'aspect-[4/3]',
    imgClassName,
    stageClassName,
    topRightOverlay,
    bottomLeftOverlay,
    bottomRightOverlay,
    variantKey,
    accentHex,
    disableHoverZoom = false,
    deviceStyle,
    onStagePointerDown,
    onStagePointerMove,
    onStagePointerUp,
    onStagePointerCancel,
    onStageClick,
    style,
}: MuralProductCanvasProps) {
    const deviceMotionRef = useRef<HTMLDivElement | null>(null);
    const swapAnimRef = useRef<Animation | null>(null);
    const prevVariantKeyRef = useRef(variantKey);

    useEffect(() => {
        if (variantKey === undefined || variantKey === prevVariantKeyRef.current) {
            prevVariantKeyRef.current = variantKey;
            return;
        }
        prevVariantKeyRef.current = variantKey;

        const el = deviceMotionRef.current;
        if (!el || typeof el.animate !== 'function' || typeof window === 'undefined') return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        swapAnimRef.current?.cancel();
        swapAnimRef.current = el.animate(
            [
                { opacity: 0.52, transform: 'translateY(4px) scale(0.96)' },
                { opacity: 1, transform: 'translateY(0px) scale(1)' },
            ],
            {
                duration: 320,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            },
        );
    }, [variantKey]);

    return (
        <div
            style={style}
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onPointerUp={onStagePointerUp}
            onPointerCancel={onStagePointerCancel}
            onClick={onStageClick}
            className={cn('urban-product-stage mural-stencil-wipe relative w-full overflow-hidden', aspectClassName, stageClassName)}
        >
            {/* Subtle flavor studio gel lighting behind mix-blend-multiply packshot */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-500"
                style={
                    accentHex
                        ? {
                              background: `radial-gradient(closest-side at 50% 48%, ${accentHex}24, transparent 74%)`,
                          }
                        : undefined
                }
            />

            {/* Device plane: mix-blend-multiply isolates pure-white packshot studio surfaces cleanly */}
            <div style={deviceStyle} className="relative z-10 h-full w-full mix-blend-multiply">
                <div ref={deviceMotionRef} className="relative h-full w-full">
                    <img
                        ref={imgRef}
                        src={resolveStorefrontImageSrc(src)}
                        srcSet={srcSet}
                        sizes={sizes}
                        alt={alt}
                        width={960}
                        height={960}
                        loading={loading}
                        decoding={decoding}
                        fetchPriority={fetchPriority}
                        onLoad={onLoad}
                        onError={onError}
                        draggable={false}
                        className={cn(
                            'h-full w-full object-contain p-5 select-none sm:p-6',
                            !disableHoverZoom && 'transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.03]',
                            imgClassName,
                        )}
                    />
                </div>
            </div>

            {topRightOverlay && <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">{topRightOverlay}</div>}
            {bottomLeftOverlay && <div className="absolute bottom-3 left-3 z-20">{bottomLeftOverlay}</div>}
            {bottomRightOverlay && <div className="absolute right-3 bottom-3 z-20">{bottomRightOverlay}</div>}
        </div>
    );
}

/**
 * Custom pod-vape with rising vapor icon used for the cart trigger instead of a generic bag/cart.
 */
export function VapeCartIcon({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn('h-6 w-6', className)}>
            <path d="M8.4 5.4C8 4 9.4 3.3 9 1.9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            <path d="M11.4 5.6C11.1 4.4 12.2 3.8 11.9 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.68" />
            <path d="M7.6 7.6H12.4L12.9 10.2H7.1L7.6 7.6Z" fill="currentColor" />
            <rect x="5.75" y="10.2" width="8.5" height="11.8" rx="2" stroke="currentColor" strokeWidth="1.85" />
            <circle cx="10" cy="17.2" r="1.1" fill="currentColor" />
        </svg>
    );
}

type InkSurfaceTone = 'paper' | 'paper-alt' | 'muted' | 'dark' | 'dark-card' | 'lime' | 'transparent';
type InkStrokeTone = 'ink' | 'soft' | 'lime' | 'light';
type InkShapeVariant = 0 | 1 | 2;

const INK_FILL_COLOR: Record<InkSurfaceTone, string> = {
    paper: '#F4F2EA',
    'paper-alt': '#EAE8E0',
    muted: '#DFDDD3',
    dark: '#0D0D0C',
    'dark-card': '#161614',
    lime: '#C8DF2D',
    transparent: 'transparent',
};

const INK_STROKE_COLOR: Record<InkStrokeTone, { color: string; opacity: number; accentOpacity: number }> = {
    ink: { color: '#0D0D0C', opacity: 0.92, accentOpacity: 0.36 },
    soft: { color: '#0D0D0C', opacity: 0.34, accentOpacity: 0.16 },
    lime: { color: '#C8DF2D', opacity: 0.9, accentOpacity: 0.42 },
    light: { color: '#EAE8E0', opacity: 0.24, accentOpacity: 0.12 },
};

const INK_SHAPE_PATHS: Record<InkShapeVariant, { outer: string; accent: string }> = {
    0: {
        outer: 'M4,5 Q64,2 128,4.2 T235,3.5 Q238,44 235.5,91.5 Q162,94.5 92,91.8 T4.2,92.5 Q2,52 4,5 Z',
        accent: 'M14,91.5 Q82,94.8 186,92.2 M234,12 Q237.2,48 234.8,82',
    },
    1: {
        outer: 'M3.5,3.8 Q78,6.2 156,2.8 T236,5.2 Q234.2,48 236.2,90.5 Q148,93.2 76,90.8 T3.8,92.8 Q5.4,48 3.5,3.8 Z',
        accent: 'M10,4.5 Q96,1.8 172,4.2 M4.2,24 Q2.2,60 4.8,84',
    },
    2: {
        outer: 'M5.2,4.6 Q58,2.2 138,5.1 T234.8,4.2 Q237.8,52 234.2,92.2 Q156,89.8 84,93.5 T4.5,90.8 Q2.2,46 5.2,4.6 Z',
        accent: 'M26,4.2 Q132,1.9 224,4.8 M22,92.6 Q112,95.2 214,91.8',
    },
};

/**
 * Renders a hand-brushed organic fill and ink contour backdrop inside any card, button,
 * or control without disturbing native element layout, click, or focus semantics.
 */
export function InkStrokeBackdrop({
    tone = 'paper',
    strokeTone = 'ink',
    variant = 0,
    strokeWidth = 1.9,
    className,
}: {
    tone?: InkSurfaceTone;
    strokeTone?: InkStrokeTone;
    variant?: InkShapeVariant;
    strokeWidth?: number;
    className?: string;
}) {
    const paths = INK_SHAPE_PATHS[variant];
    const strokeCfg = INK_STROKE_COLOR[strokeTone];

    return (
        <svg
            viewBox="0 0 240 96"
            preserveAspectRatio="none"
            aria-hidden="true"
            className={cn('pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible', className)}
        >
            <path
                d={paths.outer}
                fill={INK_FILL_COLOR[tone]}
                stroke={strokeCfg.color}
                strokeOpacity={strokeCfg.opacity}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
            />
            <path
                d={paths.accent}
                fill="none"
                stroke={strokeCfg.color}
                strokeOpacity={strokeCfg.accentOpacity}
                strokeWidth={Math.max(1.1, strokeWidth - 0.65)}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    );
}

const INK_DIVIDER_TONES: Record<InkStrokeTone, string> = {
    ink: '#0D0D0C',
    soft: 'rgba(13, 13, 12, 0.28)',
    lime: '#C8DF2D',
    light: 'rgba(234, 232, 224, 0.22)',
};

/**
 * Dry-brush ink horizontal divider replacing ruler-straight CSS borders.
 */
export function InkDivider({ tone = 'ink', className }: { tone?: InkStrokeTone; className?: string }) {
    const color = INK_DIVIDER_TONES[tone];

    return (
        <div aria-hidden="true" className={cn('pointer-events-none w-full select-none', className)}>
            <svg viewBox="0 0 600 10" preserveAspectRatio="none" className="block h-2.5 w-full overflow-visible">
                <path
                    d="M1,5.2 Q142,2.8 296,5.6 T598,4.4"
                    fill="none"
                    stroke={color}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                />
                <path
                    d="M28,7.4 Q190,5.8 392,7.8 T566,6.6"
                    fill="none"
                    stroke={color}
                    strokeOpacity="0.45"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
        </div>
    );
}

const INK_TAG_STYLES: Record<'dark' | 'lime' | 'paper' | 'soft', { fill: string; stroke: string; text: string }> = {
    dark: { fill: '#0D0D0C', stroke: '#0D0D0C', text: 'text-[#C8DF2D]' },
    lime: { fill: '#C8DF2D', stroke: '#0D0D0C', text: 'text-[#0D0D0C]' },
    paper: { fill: '#EAE8E0', stroke: 'rgba(13,13,12,0.45)', text: 'text-[#0D0D0C]' },
    soft: { fill: '#F4F2EA', stroke: 'rgba(13,13,12,0.28)', text: 'text-[#0D0D0C]' },
};

/**
 * Hand-painted brush tag badge replacing sharp 90-degree rectangular pills.
 */
export function InkTag({
    tone = 'dark',
    className,
    children,
}: {
    tone?: 'dark' | 'lime' | 'paper' | 'soft';
    className?: string;
    children: ReactNode;
}) {
    const cfg = INK_TAG_STYLES[tone];

    return (
        <span
            className={cn(
                'relative isolate inline-flex items-center gap-1.5 px-3 py-1 text-[10px] font-bold tracking-[0.14em] uppercase',
                cfg.text,
                className,
            )}
        >
            <svg
                viewBox="0 0 180 42"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0 h-full w-full"
            >
                <path
                    d="M5,6 Q48,2 96,4.5 T174,5 Q178,20 173,37 Q112,40 54,37.5 T4,36.5 Q1,21 5,6 Z"
                    fill={cfg.fill}
                    stroke={cfg.stroke}
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
            <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
        </span>
    );
}
