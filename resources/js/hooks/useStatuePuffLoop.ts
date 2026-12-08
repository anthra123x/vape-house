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

export function useStatuePuffLoop({ enabled = true }: { enabled?: boolean } = {}) {
    const stageRef = useRef<HTMLDivElement>(null);
    const armRef = useRef<HTMLDivElement>(null);
    const ledRef = useRef<HTMLSpanElement>(null);
    const ambientRef = useRef<HTMLImageElement>(null);
    const exhaleRef = useRef<HTMLImageElement>(null);

    const [reducedMotion, setReducedMotion] = useState(false);
    const [hovered, setHovered] = useState(false);

    const stateRef = useRef({
        phase: 0.02,
        inView: true,
        hovered: false,
        lastTs: 0,
        lastPhaseLabel: 'rest' as 'raise' | 'inhale' | 'exhale' | 'rest',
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
        if (reducedMotion || !enabled) return;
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
                phaseLabel = 'exhale';
            }

            const txPct = 2.45 + (-2.45 - 2.45) * lift;
            const tyPct = 3.83 + (-2.17 - 3.83) * lift;
            const rotDeg = 3.2 + (-1.6 - 3.2) * lift;

            let smokeOpacity = 0;
            let smokeScaleX = 0.55;
            let smokeX = -1.2;
            let smokeY = 0.6;
            let smokeScale = 0.84;

            if (p >= 0.37 && p < 0.92) {
                const eT = (p - 0.37) / (0.92 - 0.37);
                if (eT < 0.34) {
                    const wipe = easeOutCubic(eT / 0.34);
                    smokeScaleX = 0.55 + wipe * 0.45;
                    smokeOpacity = Math.min(0.96, easeOutCubic(eT / 0.18) * 0.96);
                    smokeX = -1.2 + wipe * 2.4;
                    smokeY = 0.6 - wipe * 1.4;
                    smokeScale = 0.84 + wipe * 0.16;
                } else {
                    const drift = (eT - 0.34) / 0.66;
                    const easedDrift = easeOutCubic(drift);
                    smokeScaleX = 1;
                    smokeOpacity = 0.96 * Math.pow(clamp01(1 - drift), 1.45);
                    smokeX = 1.2 + easedDrift * 3.8;
                    smokeY = -0.8 - easedDrift * 3.6;
                    smokeScale = 1.0 + easedDrift * 0.12;
                }
            }

            const ambientWave = Math.sin(p * Math.PI * 2);
            const ambientOpacity = 0.72 + ambientWave * 0.14;
            const ambientY = -0.6 - ambientWave * 0.8;
            const ambientX = ambientWave * 0.35;

            if (stageRef.current && st.lastPhaseLabel !== phaseLabel) {
                st.lastPhaseLabel = phaseLabel;
                stageRef.current.setAttribute('data-phase', phaseLabel);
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
                exhaleRef.current.style.transform = `translate3d(${smokeX.toFixed(2)}%, ${smokeY.toFixed(2)}%, 0) scale(${(smokeScale * smokeScaleX).toFixed(3)}, ${smokeScale.toFixed(3)})`;
            }
        };

        rafId = requestAnimationFrame(frame);
        return () => cancelAnimationFrame(rafId);
    }, [reducedMotion, enabled]);

    const triggerManualPuff = () => {
        if (reducedMotion) return;
        const st = stateRef.current;
        if (st.phase >= 0.35 || st.phase < 0.01) {
            st.phase = 0.01;
        }
    };

    return {
        stageRef,
        armRef,
        ledRef,
        ambientRef,
        exhaleRef,
        reducedMotion,
        setHovered,
        triggerManualPuff,
    };
}
