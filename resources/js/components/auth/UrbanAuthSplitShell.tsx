import { cn } from '@/lib/utils';
import { Eye, EyeOff, type LucideIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';

export interface AuthClubPerk {
    icon: LucideIcon;
    label: string;
}

export const AUTH_INPUT_CLASS =
    'mt-1.5 w-full border border-white/15 bg-[#1B1B18] px-3.5 py-2.5 text-sm text-[#F4F2EA] placeholder:text-[#6B6961] transition-colors focus:border-[#C8DF2D] focus:outline-none';

export const AUTH_LABEL_CLASS = 'block text-[11px] font-bold tracking-[0.14em] text-[#A6A49B] uppercase';

interface UrbanAuthSplitShellProps {
    badgeText: string;
    headlinePrefix: string;
    headlineHighlight: string;
    asideCopy: string;
    mobileCopy: string;
    perks: AuthClubPerk[];
    formEyebrow: string;
    formTitle: string;
    containerClassName?: string;
    children: ReactNode;
}

/**
 * Architectural dark-obsidian mural split container shared by login and register pages.
 */
export function UrbanAuthSplitShell({
    badgeText,
    headlinePrefix,
    headlineHighlight,
    asideCopy,
    mobileCopy,
    perks,
    formEyebrow,
    formTitle,
    containerClassName,
    children,
}: UrbanAuthSplitShellProps) {
    return (
        <section className={cn('mx-auto max-w-md px-4 py-10 sm:px-6 lg:max-w-4xl lg:py-16', containerClassName)}>
            <div className="relative">
                {/* Asymmetric lime stencil offset plate */}
                <span aria-hidden="true" className="pointer-events-none absolute top-2.5 -right-2 -bottom-2 left-2.5 z-0 bg-[#C8DF2D]/90" />

                <div className="relative z-10 grid overflow-hidden border border-white/15 bg-[#121210] text-[#F4F2EA] lg:grid-cols-12">
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-2 left-2 z-20 h-3 w-3 border-t-2 border-l-2 border-[#C8DF2D]"
                    />
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-2 bottom-2 z-20 h-3 w-3 border-r-2 border-b-2 border-[#C8DF2D]/60"
                    />

                    {/* Left Editorial Mural Panel (Desktop) */}
                    <aside className="urban-grain-dark relative hidden flex-col justify-between overflow-hidden border-r border-white/10 p-9 lg:col-span-5 lg:flex">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-[#C8DF2D]/15 blur-3xl"
                        />

                        <div className="relative z-10">
                            <span className="inline-flex items-center gap-1.5 bg-[#C8DF2D] px-2.5 py-1 text-[10px] font-extrabold tracking-[0.18em] text-[#0D0D0C] uppercase">
                                {badgeText}
                            </span>

                            <h1 className="font-display mt-5 text-5xl leading-[0.9] tracking-tight text-[#F4F2EA] uppercase">
                                {headlinePrefix} <span className="text-[#C8DF2D]">{headlineHighlight}</span>
                            </h1>

                            <p className="mt-4 text-sm leading-relaxed text-[#A6A49B]">{asideCopy}</p>

                            <ul className="mt-8 space-y-3.5 border-t border-white/10 pt-6">
                                {perks.map(({ icon: Icon, label }) => (
                                    <li key={label} className="flex items-center gap-3 text-xs text-[#EAE8E0]">
                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#C8DF2D]/35 bg-[#C8DF2D]/10 text-[#C8DF2D]">
                                            <Icon className="h-3.5 w-3.5" />
                                        </span>
                                        <span>{label}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="relative z-10 mt-10 flex items-center justify-between border-t border-white/10 pt-4 text-[10px] font-semibold tracking-[0.18em] text-[#78756C] uppercase">
                            <span>Bogotá · Colombia</span>
                            <span className="text-[#C8DF2D]">100% Original</span>
                        </div>
                    </aside>

                    {/* Right Obsidian Form Panel */}
                    <div className="p-7 sm:p-9 lg:col-span-7 lg:p-10">
                        <div className="mb-6 lg:hidden">
                            <span className="inline-flex bg-[#C8DF2D] px-2.5 py-0.5 text-[10px] font-extrabold tracking-[0.16em] text-[#0D0D0C] uppercase">
                                {badgeText}
                            </span>
                            <h1 className="font-display mt-3 text-4xl leading-[0.92] tracking-tight text-[#F4F2EA] uppercase">
                                {headlinePrefix} <span className="text-[#C8DF2D]">{headlineHighlight}</span>
                            </h1>
                            <p className="mt-2 text-xs text-[#A6A49B]">{mobileCopy}</p>
                        </div>

                        <div className="hidden lg:block">
                            <p className="text-[11px] font-bold tracking-[0.18em] text-[#C8DF2D] uppercase">{formEyebrow}</p>
                            <h2 className="font-display mt-1 text-2xl tracking-tight text-[#F4F2EA] uppercase">{formTitle}</h2>
                        </div>

                        {children}
                    </div>
                </div>
            </div>
        </section>
    );
}

interface AuthPasswordFieldProps {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    autoComplete: string;
    error?: string;
    labelRightSlot?: ReactNode;
    placeholder?: string;
}

/**
 * Obsidian password input with integrated visibility toggle for auth forms.
 */
export function AuthPasswordField({
    id,
    label,
    value,
    onChange,
    autoComplete,
    error,
    labelRightSlot,
    placeholder = '••••••••',
}: AuthPasswordFieldProps) {
    const [visible, setVisible] = useState(false);

    return (
        <div>
            <div className="flex items-center justify-between">
                <label htmlFor={id} className="text-[11px] font-bold tracking-[0.14em] text-[#A6A49B] uppercase">
                    {label}
                </label>
                {labelRightSlot}
            </div>
            <div className="relative mt-1.5">
                <input
                    id={id}
                    type={visible ? 'text' : 'password'}
                    required
                    autoComplete={autoComplete}
                    placeholder={placeholder}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="w-full border border-white/15 bg-[#1B1B18] py-2.5 pr-10 pl-3.5 text-sm text-[#F4F2EA] transition-colors placeholder:text-[#6B6961] focus:border-[#C8DF2D] focus:outline-none"
                />
                <button
                    type="button"
                    onClick={() => setVisible((prev) => !prev)}
                    aria-label={visible ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
                    className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-[#78756C] transition-colors hover:text-[#C8DF2D] focus:outline-none focus-visible:text-[#C8DF2D]"
                >
                    {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
            </div>
            {error && <p className="mt-1.5 text-xs text-red-400">{error}</p>}
        </div>
    );
}
