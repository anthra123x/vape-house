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
    threshold = 0.02,
    rootMargin = '80px 0px -16px 0px',
    readyWhen = true,
    maxWaitMs = 450,
}: RevealOnceProps) {
    const ref = useRef<HTMLDivElement>(null);
    const [inView, setInView] = useState(false);
    const [waitExpired, setWaitExpired] = useState(false);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;

        const rect = el.getBoundingClientRect();
        if (typeof IntersectionObserver === 'undefined' || (rect.height > 0 && rect.top < window.innerHeight + 60)) {
            setInView(true);
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setInView(true);
                    observer.disconnect();
                }
            },
            { threshold, rootMargin },
        );

        observer.observe(el);

        return () => observer.disconnect();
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
