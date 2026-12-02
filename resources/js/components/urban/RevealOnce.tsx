import { type ReactNode, useEffect, useRef, useState } from 'react';

interface RevealOnceProps {
    children: ReactNode;
    className?: string;
    as?: 'div' | 'section';
}

export function RevealOnce({ children, className, as = 'div' }: RevealOnceProps) {
    const ref = useRef<HTMLDivElement>(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;

        if (typeof IntersectionObserver === 'undefined') {
            setVisible(true);
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setVisible(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    const Tag = as;

    return (
        <Tag ref={ref} data-visible={visible ? 'true' : 'false'} className={className}>
            {children}
        </Tag>
    );
}
