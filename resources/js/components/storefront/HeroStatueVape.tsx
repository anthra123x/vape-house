import { useEffect, useRef, useState } from 'react';

const CYCLE_MS = 6400;

function clamp01(v: number): number {
    return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t: number): number {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
    const x = clamp01(t);
    return 1 - Math.pow(1 - x, 3);
}

export function HeroStatueVape() {
    const stageRef = useRef<HTMLDivElement>(null);
    const armRef = useRef<HTMLDivElement>(null);
    const ledRef = useRef<HTMLSpanElement>(null);
    const ambientRef = useRef<HTMLImageElement>(null);
    const exhaleRef = useRef<HTMLImageElement>(null);

    const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
        typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false,
    );
    const [hovered, setHovered] = useState(false);

    const stateRef = useRef({
        phase: 0.02,
        inView: true,
        hovered: false,
        lastTs: 0,
    });

    stateRef.current.hovered = hovered;

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        const sync = () => setReducedMotion(mq.matches);
        sync();
        mq.addEventListener('change', sync);
        return () => mq.removeEventListener('change', sync);
    }, []);

    useEffect(() => {
        if (reducedMotion) return;
        const el = stageRef.current;
        if (!el || typeof IntersectionObserver === 'undefined') return;

        const io = new IntersectionObserver(
            (entries) => {
                stateRef.current.inView = entries.some((entry) => entry.isIntersecting);
            },
            { threshold: 0.05 },
        );
        io.observe(el);
        return () => io.disconnect();
    }, [reducedMotion]);

    useEffect(() => {
        if (reducedMotion) return;

        let rafId = 0;

        const frame = (ts: number) => {
            rafId = requestAnimationFrame(frame);

            if (document.visibilityState !== 'visible' || !stateRef.current.inView) {
                stateRef.current.lastTs = ts;
                return;
            }

            const prevTs = stateRef.current.lastTs || ts;
            const dt = Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000));
            stateRef.current.lastTs = ts;

            const st = stateRef.current;
            const speedMul = st.hovered ? 1.12 : 1.0;
            st.phase = (st.phase + (dt * 1000 * speedMul) / CYCLE_MS) % 1;
            const p = st.phase;

            // 1. Arm motion + pod lime LED timing
            let lift = 0;
            let ledIntensity = 0;
            let phaseLabel: 'raise' | 'inhale' | 'exhale' | 'rest' = 'rest';

            if (p < 0.17) {
                lift = easeInOutCubic(p / 0.17);
                phaseLabel = 'raise';
            } else if (p < 0.35) {
                const drawT = (p - 0.17) / 0.18;
                lift = 1 + Math.sin(drawT * Math.PI) * 0.025;
                ledIntensity = Math.sin(drawT * Math.PI);
                phaseLabel = 'inhale';
            } else if (p < 0.52) {
                lift = 1 - easeInOutCubic((p - 0.35) / 0.17);
                phaseLabel = p > 0.38 ? 'exhale' : 'raise';
            } else if (p < 0.9) {
                lift = 0;
                phaseLabel = 'exhale';
            } else {
                lift = 0;
                phaseLabel = 'rest';
            }

            const txPct = 2.45 + (-2.45 - 2.45) * lift;
            const tyPct = 3.83 + (-2.17 - 3.83) * lift;
            const rotDeg = 3.2 + (-1.6 - 3.2) * lift;

            // 2. Photographic exhale plume streaming cleanly from lips (x ~55.1%, y ~45.7%)
            let smokeOpacity = 0;
            let smokeRightClip = 52;
            let smokeX = -1.2;
            let smokeY = 0.6;
            let smokeScale = 0.84;

            if (p >= 0.37 && p < 0.92) {
                const eT = (p - 0.37) / (0.92 - 0.37); // 0 -> 1 over exhale span
                if (eT < 0.34) {
                    // Wipe smoothly outward from lips into full wispy plume
                    const wipe = easeOutCubic(eT / 0.34);
                    smokeRightClip = 52 * (1 - wipe);
                    smokeOpacity = Math.min(0.96, easeOutCubic(eT / 0.18) * 0.96);
                    smokeX = -1.2 + wipe * 2.4;
                    smokeY = 0.6 - wipe * 1.4;
                    smokeScale = 0.84 + wipe * 0.16;
                } else {
                    // Drift upward & rightward and dissolve gently
                    const drift = (eT - 0.34) / 0.66;
                    const easedDrift = easeOutCubic(drift);
                    smokeRightClip = 0;
                    smokeOpacity = 0.96 * Math.pow(clamp01(1 - drift), 1.45);
                    smokeX = 1.2 + easedDrift * 3.8;
                    smokeY = -0.8 - easedDrift * 3.6;
                    smokeScale = 1.0 + easedDrift * 0.12;
                }
            }

            // 3. Ambient lower curls breathing gently around torso/plinth
            const ambientWave = Math.sin(p * Math.PI * 2);
            const ambientOpacity = 0.72 + ambientWave * 0.14;
            const ambientY = -0.6 - ambientWave * 0.8;
            const ambientX = ambientWave * 0.35;

            if (stageRef.current) {
                stageRef.current.setAttribute('data-phase', phaseLabel);
                stageRef.current.setAttribute('data-smoke-opacity', smokeOpacity.toFixed(2));
            }
            if (armRef.current) {
                armRef.current.style.transform = `translate3d(${txPct.toFixed(3)}%, ${tyPct.toFixed(3)}%, 0) rotate(${rotDeg.toFixed(2)}deg)`;
            }
            if (ledRef.current) {
                ledRef.current.style.opacity = ledIntensity.toFixed(3);
                ledRef.current.style.transform = `translate(-50%, -50%) scale(${(0.8 + ledIntensity * 0.4).toFixed(3)})`;
            }
            if (ambientRef.current) {
                ambientRef.current.style.opacity = ambientOpacity.toFixed(3);
                ambientRef.current.style.transform = `translate3d(${ambientX.toFixed(2)}%, ${ambientY.toFixed(2)}%, 0) scale(1.02)`;
            }
            if (exhaleRef.current) {
                exhaleRef.current.style.opacity = smokeOpacity.toFixed(3);
                exhaleRef.current.style.clipPath = `inset(0 ${smokeRightClip.toFixed(1)}% 0 0)`;
                exhaleRef.current.style.transform = `translate3d(${smokeX.toFixed(2)}%, ${smokeY.toFixed(2)}%, 0) scale(${smokeScale.toFixed(3)})`;
            }
        };

        rafId = requestAnimationFrame(frame);
        return () => cancelAnimationFrame(rafId);
    }, [reducedMotion]);

    const triggerManualPuff = () => {
        if (reducedMotion) return;
        const st = stateRef.current;
        if (st.phase >= 0.35 || st.phase < 0.01) {
            st.phase = 0.01;
        }
    };

    if (reducedMotion) {
        return (
            <div className="relative z-10 mx-auto aspect-[896/1200] w-full max-w-[390px] overflow-hidden border-2 border-[#0D0D0C] bg-[#0D0D0C] shadow-[10px_10px_0px_0px_#C8DF2D] sm:max-w-[405px]">
                <img
                    src="/images/collage/hero-statue-vape.webp"
                    alt="Escultura clásica usando vape VAPRZ"
                    width={896}
                    height={1200}
                    fetchPriority="high"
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
            className="relative z-10 mx-auto aspect-[896/1200] w-full max-w-[390px] cursor-pointer overflow-hidden border-2 border-[#0D0D0C] bg-[#EAE8E0] shadow-[10px_10px_0px_0px_#C8DF2D] select-none focus:outline-2 focus:outline-offset-4 focus:outline-[#0D0D0C] sm:max-w-[405px]"
        >
            {/* Layer 1: Clean static monochrome halftone bust & collage frame */}
            <img
                src="/images/collage/hero-statue-base.webp"
                alt="Escultura clásica usando vape VAPRZ"
                width={896}
                height={1200}
                fetchPriority="high"
                className="pointer-events-none h-full w-full object-cover"
                draggable={false}
            />

            {/* Layer 2: Original photographic rising ambient curls around lower bust & pedestal */}
            <img
                ref={ambientRef}
                src="/images/collage/hero-smoke-ambient.webp"
                alt=""
                aria-hidden="true"
                width={896}
                height={1200}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover will-change-transform"
                style={{ opacity: 0.72 }}
                draggable={false}
            />

            {/* Layer 3: Articulated halftone forearm + sleek pod vape */}
            <div
                ref={armRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 will-change-transform"
                style={{
                    transformOrigin: '91.5% 95%',
                    transform: 'translate3d(2.45%, 3.83%, 0) rotate(3.2deg)',
                }}
            >
                <img
                    src="/images/collage/hero-arm-vape.webp"
                    alt=""
                    width={1024}
                    height={1340}
                    className="absolute top-0 left-0 max-w-none"
                    style={{ width: '114.2857%', height: '111.6667%' }}
                    draggable={false}
                />
                {/* Acid-lime LED puff indicator locked to pod chassis */}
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

            {/* Layer 4: Original photographic exhale smoke plume pouring out of statue lips */}
            <img
                ref={exhaleRef}
                src="/images/collage/hero-smoke-exhale.webp"
                alt=""
                aria-hidden="true"
                width={896}
                height={1200}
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
