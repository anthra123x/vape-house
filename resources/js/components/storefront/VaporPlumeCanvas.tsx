import { useCallback, useEffect, useRef } from 'react';

interface VaporParticle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    maxRadius: number;
    alpha: number;
    age: number;
    maxAge: number;
    swayFreq: number;
    swayAmp: number;
    phase: number;
}

interface VaporPlumeCanvasProps {
    inhaling: boolean;
    exhaleSeq: number;
    nozzleXRatio: number;
    nozzleYRatio: number;
    accentHex?: string | null;
}

function parseHexToRgb(hex?: string | null): [number, number, number] {
    if (!hex) return [244, 242, 234];
    const clean = hex.replace('#', '').trim();
    const expanded = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean;
    if (!/^[0-9a-fA-F]{6}$/.test(expanded)) return [244, 242, 234];
    return [parseInt(expanded.slice(0, 2), 16), parseInt(expanded.slice(2, 4), 16), parseInt(expanded.slice(4, 6), 16)];
}

/**
 * 60fps HTML5 canvas volumetric vapor mist rising smoothly from the device mouthpiece
 * while simulating a draw or releasing an exhale plume.
 */
export function VaporPlumeCanvas({ inhaling, exhaleSeq, nozzleXRatio, nozzleYRatio, accentHex }: VaporPlumeCanvasProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const particlesRef = useRef<VaporParticle[]>([]);
    const inhalingRef = useRef(inhaling);
    const nozzleRef = useRef({ x: nozzleXRatio, y: nozzleYRatio });
    const sizeRef = useRef({ width: 400, height: 300 });
    const accentRef = useRef<[number, number, number]>(parseHexToRgb(accentHex));
    const rafIdRef = useRef<number>(0);
    const runningRef = useRef<boolean>(false);
    const lastTsRef = useRef<number>(0);
    const spawnAccumRef = useRef<number>(0);
    const lastExhaleRef = useRef<number>(exhaleSeq);

    useEffect(() => {
        inhalingRef.current = inhaling;
    }, [inhaling]);

    useEffect(() => {
        nozzleRef.current = { x: nozzleXRatio, y: nozzleYRatio };
    }, [nozzleXRatio, nozzleYRatio]);

    useEffect(() => {
        accentRef.current = parseHexToRgb(accentHex);
    }, [accentHex]);

    const spawnParticle = useCallback((burst: boolean) => {
        const { width, height } = sizeRef.current;
        const { x: nx, y: ny } = nozzleRef.current;
        const originX = width * nx;
        const originY = height * ny;
        const spread = burst ? 26 : 12;

        particlesRef.current.push({
            x: originX + (Math.random() - 0.5) * 6,
            y: originY + (Math.random() - 0.5) * 4,
            vx: (Math.random() - 0.35) * spread,
            vy: -(burst ? 26 + Math.random() * 24 : 18 + Math.random() * 16),
            radius: burst ? 10 + Math.random() * 8 : 6 + Math.random() * 6,
            maxRadius: burst ? 44 + Math.random() * 28 : 28 + Math.random() * 20,
            alpha: burst ? 0.66 + Math.random() * 0.18 : 0.44 + Math.random() * 0.16,
            age: 0,
            maxAge: burst ? 1.8 + Math.random() * 0.6 : 1.3 + Math.random() * 0.45,
            swayFreq: 2.0 + Math.random() * 1.6,
            swayAmp: burst ? 22 + Math.random() * 16 : 11 + Math.random() * 10,
            phase: Math.random() * Math.PI * 2,
        });
    }, []);

    const ensureLoop = useCallback(() => {
        if (typeof window === 'undefined' || runningRef.current) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        runningRef.current = true;
        lastTsRef.current = 0;

        const tick = (ts: number) => {
            if (!lastTsRef.current) lastTsRef.current = ts;
            const dt = Math.min(0.05, (ts - lastTsRef.current) / 1000);
            lastTsRef.current = ts;

            if (inhalingRef.current) {
                spawnAccumRef.current += dt * 28;
                while (spawnAccumRef.current >= 1) {
                    spawnParticle(false);
                    spawnAccumRef.current -= 1;
                }
            }

            const { width, height } = sizeRef.current;
            ctx.clearRect(0, 0, width, height);

            const [r, g, b] = accentRef.current;
            // Balanced studio mist tone (cool slate-pearl + subtle flavor tint) so wisps read cleanly against a bright #FFF/#F3F1E9 backdrop
            const coreR = Math.round(92 * 0.72 + r * 0.28);
            const coreG = Math.round(98 * 0.72 + g * 0.28);
            const coreB = Math.round(108 * 0.72 + b * 0.28);

            const nextParticles: VaporParticle[] = [];
            for (const p of particlesRef.current) {
                p.age += dt;
                if (p.age >= p.maxAge) continue;

                const t = p.age / p.maxAge;
                const curl = Math.sin(p.age * p.swayFreq + p.phase) * p.swayAmp;
                p.x += (p.vx + curl) * dt;
                p.y += p.vy * dt;
                p.vy *= 0.992;

                const currentRadius = p.radius + (p.maxRadius - p.radius) * Math.pow(t, 0.72);
                const fadeIn = Math.min(1, t * 5);
                const fadeOut = Math.pow(1 - t, 1.35);
                const currentAlpha = p.alpha * fadeIn * fadeOut;

                if (currentAlpha > 0.01) {
                    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, currentRadius);
                    grad.addColorStop(0, `rgba(${coreR}, ${coreG}, ${coreB}, ${(currentAlpha * 0.85).toFixed(3)})`);
                    grad.addColorStop(0.5, `rgba(175, 180, 186, ${(currentAlpha * 0.42).toFixed(3)})`);
                    grad.addColorStop(1, 'rgba(175, 180, 186, 0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2);
                    ctx.fill();
                }

                nextParticles.push(p);
            }
            particlesRef.current = nextParticles;

            if (inhalingRef.current || particlesRef.current.length > 0) {
                rafIdRef.current = requestAnimationFrame(tick);
            } else {
                runningRef.current = false;
                lastTsRef.current = 0;
            }
        };

        rafIdRef.current = requestAnimationFrame(tick);
    }, [spawnParticle]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || typeof window === 'undefined') return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            sizeRef.current = { width: rect.width, height: rect.height };
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(rect.width * dpr);
            canvas.height = Math.round(rect.height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        resize();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
        ro?.observe(canvas);

        return () => {
            cancelAnimationFrame(rafIdRef.current);
            runningRef.current = false;
            ro?.disconnect();
        };
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (exhaleSeq !== lastExhaleRef.current) {
            lastExhaleRef.current = exhaleSeq;
            if (!reducedMotion) {
                for (let i = 0; i < 16; i += 1) {
                    spawnParticle(true);
                }
                ensureLoop();
            }
        }

        if (inhaling) {
            if (reducedMotion) {
                const canvas = canvasRef.current;
                const ctx = canvas?.getContext('2d');
                if (ctx) {
                    const { width, height } = sizeRef.current;
                    const ox = width * nozzleXRatio;
                    const oy = height * nozzleYRatio;
                    ctx.clearRect(0, 0, width, height);
                    const grad = ctx.createRadialGradient(ox, oy - 22, 2, ox, oy - 22, 48);
                    grad.addColorStop(0, 'rgba(245, 244, 239, 0.55)');
                    grad.addColorStop(1, 'rgba(245, 244, 239, 0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(ox, oy - 22, 48, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else {
                ensureLoop();
            }
        } else if (reducedMotion) {
            const ctx = canvasRef.current?.getContext('2d');
            if (ctx) {
                const { width, height } = sizeRef.current;
                ctx.clearRect(0, 0, width, height);
            }
        }
    }, [inhaling, exhaleSeq, nozzleXRatio, nozzleYRatio, ensureLoop, spawnParticle]);

    return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 h-full w-full" />;
}
