import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';

interface RevealOnceProps {
    children: ReactNode;
    className?: string;
    style?: CSSProperties;
    as?: 'div' | 'section' | 'article';
    threshold?: number;
    rootMargin?: string;
    readyWhen?: boolean;
    maxWaitMs?: number;
}

export function RevealOnce({
    children,
    className,
    style,
    as = 'div',
    threshold = 0.06,
    rootMargin = '0px 0px -24px 0px',
    readyWhen = true,
    maxWaitMs = 650,
}: RevealOnceProps) {
    const ref = useRef<HTMLDivElement>(null);
    const [inView, setInView] = useState(false);
    const [waitExpired, setWaitExpired] = useState(false);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;

        let done = false;
        let rafId = 0;

        const checkInView = () => {
            if (done) return true;
            const rect = el.getBoundingClientRect();
            if (rect.height > 0 && rect.top < window.innerHeight - 16) {
                done = true;
                setInView(true);
                return true;
            }
            return false;
        };

        if (typeof IntersectionObserver === 'undefined' || checkInView()) {
            setInView(true);
            return;
        }

        let observer: IntersectionObserver | null = null;

        const cleanup = () => {
            observer?.disconnect();
            window.removeEventListener('scroll', onScroll);
            if (rafId) {
                window.cancelAnimationFrame(rafId);
                rafId = 0;
            }
        };

        const onScroll = () => {
            if (done || rafId) return;
            rafId = window.requestAnimationFrame(() => {
                rafId = 0;
                if (checkInView()) {
                    cleanup();
                }
            });
        };

        observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting) || checkInView()) {
                    done = true;
                    setInView(true);
                    cleanup();
                }
            },
            { threshold, rootMargin },
        );

        observer.observe(el);
        window.addEventListener('scroll', onScroll, { passive: true });

        return cleanup;
    }, [threshold, rootMargin]);

    useEffect(() => {
        if (!inView || readyWhen || waitExpired) return;
        const timer = window.setTimeout(() => setWaitExpired(true), maxWaitMs);
        return () => window.clearTimeout(timer);
    }, [inView, readyWhen, waitExpired, maxWaitMs]);

    const visible = inView && (readyWhen || waitExpired);
    const Tag = as;

    return (
        <Tag ref={ref} data-visible={visible ? 'true' : 'false'} style={style} className={className}>
            {children}
        </Tag>
    );
}
