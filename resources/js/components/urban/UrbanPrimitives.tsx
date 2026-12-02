import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function TornEdgeDivider({ fill = '#0D0D0C', flip = false, className }: { fill?: string; flip?: boolean; className?: string }) {
    return (
        <div
            aria-hidden="true"
            className={cn('pointer-events-none w-full overflow-hidden leading-none select-none', flip && 'rotate-180', className)}
        >
            <svg viewBox="0 0 1440 44" preserveAspectRatio="none" className="block h-8 w-full md:h-11">
                <path
                    fill={fill}
                    d="M0,44 L0,22 L28,16 L54,24 L84,12 L118,21 L148,9 L179,19 L212,11 L248,24 L276,14 L312,20 L345,7 L379,18 L416,12 L448,25 L483,10 L519,17 L552,8 L591,21 L624,13 L658,23 L695,9 L732,19 L768,11 L804,22 L839,8 L875,18 L912,12 L947,24 L983,10 L1022,19 L1056,7 L1095,21 L1132,12 L1168,23 L1204,9 L1241,18 L1278,11 L1315,24 L1352,13 L1388,20 L1418,12 L1440,18 L1440,44 Z"
                />
            </svg>
        </div>
    );
}

export function LimeHighlight({ children, className, animate = false }: { children: ReactNode; className?: string; animate?: boolean }) {
    return (
        <span className={cn('relative isolate inline-block px-2 py-0.5', className)}>
            <span
                aria-hidden="true"
                className={cn('urban-brush-btn absolute inset-0 z-0 scale-x-105 -rotate-1 bg-[#C8DF2D]', animate && 'anim-brush-wipe')}
            />
            <span className="relative z-10 text-[#0D0D0C]">{children}</span>
        </span>
    );
}

export function AcidAsterisk({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 48 48" className={cn('inline-block h-10 w-10 text-[#C8DF2D]', className)} fill="none" aria-hidden="true">
            <path d="M24 4V44M6.5 14L41.5 34M41.5 14L6.5 34" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
        </svg>
    );
}

export function ScribbleArrow({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 84 44" className={cn('h-8 w-16 text-[#EAE8E0]', className)} fill="none" aria-hidden="true">
            <path
                d="M4 28C16 28 24 14 19 10C15 7 10 15 17 20C27 27 49 23 76 18M76 18L65 11M76 18L67 27"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

export function HandUnderline({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 180 14" className={cn('block h-3 w-full text-[#C8DF2D]', className)} fill="none" aria-hidden="true">
            <path d="M2 9C44 3 128 2 178 8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </svg>
    );
}

export function TapeStrip({ className }: { className?: string }) {
    return <span aria-hidden="true" className={cn('pointer-events-none block h-4 w-14 bg-[#C8DF2D]/85 shadow-xs backdrop-blur-[1px]', className)} />;
}

interface BrushButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'dark' | 'lime';
    arrow?: boolean;
    children: ReactNode;
}

export function BrushButton({ variant = 'dark', arrow = true, className, children, ...props }: BrushButtonProps) {
    return (
        <button
            {...props}
            className={cn(
                'urban-brush-btn anim-press group inline-flex cursor-pointer items-center justify-center gap-3 px-6 py-3 text-xs font-bold tracking-[0.12em] uppercase disabled:cursor-not-allowed disabled:opacity-50',
                variant === 'dark' ? 'bg-[#0D0D0C] text-[#EAE8E0] hover:bg-[#1E1E1B]' : 'bg-[#C8DF2D] text-[#0D0D0C] hover:bg-[#D6EE36]',
                className,
            )}
        >
            <span>{children}</span>
            {arrow && (
                <span
                    aria-hidden="true"
                    className={cn(
                        'text-base leading-none transition-transform duration-150 group-hover:translate-x-1',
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
                'urban-brush-btn anim-press group inline-flex items-center justify-center gap-3 px-6 py-3 text-xs font-bold tracking-[0.12em] uppercase',
                variant === 'dark' ? 'bg-[#0D0D0C] text-[#EAE8E0] hover:bg-[#1E1E1B]' : 'bg-[#C8DF2D] text-[#0D0D0C] hover:bg-[#D6EE36]',
                className,
            )}
        >
            <span>{children}</span>
            {arrow && (
                <span
                    aria-hidden="true"
                    className={cn(
                        'text-base leading-none transition-transform duration-150 group-hover:translate-x-1',
                        variant === 'dark' ? 'text-[#C8DF2D]' : 'text-[#0D0D0C]',
                    )}
                >
                    →
                </span>
            )}
        </Link>
    );
}
