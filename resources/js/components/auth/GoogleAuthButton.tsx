import { cn } from '@/lib/utils';

interface GoogleAuthButtonProps {
    label?: string;
    error?: string;
    variant?: 'light' | 'dark';
}

export function GoogleAuthButton({ label = 'CONTINUAR CON GOOGLE', error, variant = 'light' }: GoogleAuthButtonProps) {
    const isDark = variant === 'dark';

    return (
        <div>
            <a
                href={route('auth.google.redirect')}
                className={cn(
                    'flex w-full items-center justify-center gap-3 px-4 py-3 text-xs font-bold tracking-[0.14em] uppercase transition-colors duration-200',
                    isDark
                        ? 'border border-white/15 bg-[#1B1B18] text-[#F4F2EA] hover:border-[#C8DF2D] hover:bg-[#22221E]'
                        : 'anim-press border-2 border-[#0D0D0C] bg-[#EAE8E0] text-[#0D0D0C] hover:bg-[#C8DF2D]',
                )}
            >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
                    />
                    <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.09A12 12 0 0 0 12 24Z"
                    />
                    <path fill="#FBBC05" d="M5.28 14.3a7.18 7.18 0 0 1 0-4.6V6.61H1.27a12 12 0 0 0 0 10.78l4.01-3.09Z" />
                    <path
                        fill="#EA4335"
                        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4.01 3.09C6.23 6.86 8.88 4.75 12 4.75Z"
                    />
                </svg>
                <span>{label}</span>
            </a>
            {error && (
                <p
                    className={cn(
                        'mt-2 border px-3 py-2 text-xs font-semibold',
                        isDark ? 'border-red-400/40 bg-red-950/60 text-red-200' : 'border-[#B91C1C]/40 bg-[#FEE2E2] text-[#991B1B]',
                    )}
                >
                    {error}
                </p>
            )}
        </div>
    );
}
