import { useStatuePuffLoop } from '@/hooks/useStatuePuffLoop';
import { preloadAndDecodeImage } from '@/lib/imagePreload';
import { useEffect, useState } from 'react';

const HERO_OVERLAY_LAYERS = [
    '/images/collage/hero-arm-vape.webp',
    '/images/collage/hero-smoke-ambient.webp',
    '/images/collage/hero-smoke-exhale.webp',
];

export function HeroStatueVape() {
    const [overlaysReady, setOverlaysReady] = useState(false);

    useEffect(() => {
        let cancelled = false;
        void Promise.all(HERO_OVERLAY_LAYERS.map((src) => preloadAndDecodeImage(src))).then(() => {
            if (!cancelled) {
                setOverlaysReady(true);
            }
        });
        return () => {
            cancelled = true;
        };
    }, []);

    const { stageRef, armRef, ledRef, ambientRef, exhaleRef, reducedMotion, setHovered, triggerManualPuff } = useStatuePuffLoop({
        enabled: overlaysReady,
    });

    if (reducedMotion) {
        return (
            <div className="wall-ink relative z-10 mx-auto aspect-[896/1200] w-full max-w-[390px] overflow-hidden bg-transparent brightness-[1.08] contrast-[1.05] [mask-image:radial-gradient(ellipse_92%_94%_at_50%_50%,#000_68%,transparent_99%)] sm:max-w-[405px]">
                <img
                    src="/images/collage/hero-statue-vape.webp"
                    alt="Escultura clásica usando vape VAPRZ"
                    width={896}
                    height={1200}
                    fetchPriority="high"
                    decoding="sync"
                    className="h-full w-full object-cover"
                />
            </div>
        );
    }

    return (
        <div
            ref={stageRef}
            data-phase="rest"
            data-smoke-opacity="0.00"
            role="button"
            tabIndex={0}
            aria-label="Escultura clásica inhalando vape y exhalando vapor — pulsa para activar calada"
            onClick={triggerManualPuff}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerManualPuff();
                }
            }}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            className="wall-ink relative z-10 mx-auto aspect-[896/1200] w-full max-w-[390px] cursor-pointer overflow-hidden bg-transparent brightness-[1.08] contrast-[1.05] select-none [mask-image:radial-gradient(ellipse_92%_94%_at_50%_50%,#000_68%,transparent_99%)] focus:outline-2 focus:outline-offset-4 focus:outline-[#0D0D0C] sm:max-w-[405px]"
        >
            <img
                src="/images/collage/hero-statue-base.webp"
                alt="Escultura clásica usando vape VAPRZ"
                width={896}
                height={1200}
                fetchPriority="high"
                decoding="sync"
                className="pointer-events-none h-full w-full object-cover"
                draggable={false}
            />

            <img
                ref={ambientRef}
                src="/images/collage/hero-smoke-ambient.webp"
                alt=""
                aria-hidden="true"
                width={896}
                height={1200}
                loading="lazy"
                decoding="async"
                className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-200 will-change-transform ${overlaysReady ? 'opacity-100' : 'opacity-0'}`}
                style={{ opacity: overlaysReady ? 0.72 : 0 }}
                draggable={false}
            />

            <div
                ref={armRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-200 will-change-transform"
                style={{
                    opacity: overlaysReady ? 1 : 0,
                    transformOrigin: '91.5% 95%',
                    transform: 'translate3d(2.45%, 3.83%, 0) rotate(3.2deg)',
                }}
            >
                <img
                    src="/images/collage/hero-arm-vape.webp"
                    alt=""
                    width={1024}
                    height={1340}
                    loading="lazy"
                    decoding="async"
                    className="absolute top-0 left-0 max-w-none"
                    style={{ width: '114.2857%', height: '111.6667%' }}
                    draggable={false}
                />
                <span
                    ref={ledRef}
                    className="pointer-events-none absolute block h-1.5 w-1.5 rounded-full bg-[#C8DF2D]"
                    style={{
                        left: '61.2%',
                        top: '52.8%',
                        opacity: 0,
                        transform: 'translate(-50%, -50%) scale(0.8)',
                        boxShadow: '0 0 7px 2px rgba(200, 223, 45, 0.85)',
                    }}
                />
            </div>

            <img
                ref={exhaleRef}
                src="/images/collage/hero-smoke-exhale.webp"
                alt=""
                aria-hidden="true"
                width={896}
                height={1200}
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover will-change-[transform,opacity,clip-path]"
                style={{
                    transformOrigin: '55.1% 45.7%',
                    opacity: 0,
                    clipPath: 'inset(0 52% 0 0)',
                    filter: 'drop-shadow(0 1px 4px rgba(13, 13, 12, 0.14))',
                }}
                draggable={false}
            />
        </div>
    );
}
