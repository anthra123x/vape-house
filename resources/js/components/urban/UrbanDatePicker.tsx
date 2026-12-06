import { TapeStrip } from '@/components/urban/UrbanPrimitives';
import {
    DateParts,
    MONTHS_ES,
    WEEKDAYS_ES,
    buildCalendarCells,
    formatDisplayDate,
    formatIsoDate,
    getTodayParts,
    parseFlexibleDate,
    parseIsoDate,
    stepYearMonth,
} from '@/lib/date';
import { cn } from '@/lib/utils';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';

interface UrbanDatePickerProps {
    id: string;
    value: string;
    onChange: (isoDate: string) => void;
    required?: boolean;
    minYear?: number;
    maxIsoDate?: string;
    defaultYearOffset?: number;
    placeholder?: string;
    className?: string;
    inputClassName?: string;
    align?: 'left' | 'right';
    variant?: 'light' | 'dark';
}

export function UrbanDatePicker({
    id,
    value,
    onChange,
    required = false,
    minYear = 1930,
    maxIsoDate,
    defaultYearOffset = -22,
    placeholder = 'dd/mm/aaaa',
    className,
    inputClassName,
    align = 'left',
    variant = 'light',
}: UrbanDatePickerProps) {
    const isDark = variant === 'dark';
    const today = useMemo(() => getTodayParts(), []);
    const todayIso = useMemo(() => formatIsoDate(today), [today]);
    const effectiveMaxIso = maxIsoDate ?? todayIso;
    const maxYear = Number(effectiveMaxIso.slice(0, 4)) || today.year;

    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const parsedValue = useMemo(() => parseIsoDate(value), [value]);

    const [open, setOpen] = useState(false);
    const [dropUp, setDropUp] = useState(false);
    const [offsetLeftPx, setOffsetLeftPx] = useState(0);
    const [textInput, setTextInput] = useState(() => (parsedValue ? formatDisplayDate(parsedValue) : ''));
    const [viewYear, setViewYear] = useState(() => parsedValue?.year ?? Math.max(minYear, today.year + defaultYearOffset));
    const [viewMonth, setViewMonth] = useState(() => parsedValue?.month ?? today.month);

    useEffect(() => {
        if (parsedValue) {
            setTextInput(formatDisplayDate(parsedValue));
            setViewYear(parsedValue.year);
            setViewMonth(parsedValue.month);
        } else if (value === '') {
            const preHydrated = parseFlexibleDate(inputRef.current?.value ?? '');
            if (preHydrated) onChange(formatIsoDate(preHydrated));
        }
    }, [parsedValue, value, onChange]);

    useEffect(() => {
        if (!open) return;

        const onPointerDown = (event: PointerEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
        };

        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const yearOptions = useMemo(() => {
        const years: number[] = [];
        for (let y = maxYear; y >= minYear; y--) years.push(y);
        return years;
    }, [maxYear, minYear]);

    const cells = useMemo(() => buildCalendarCells(viewYear, viewMonth), [viewYear, viewMonth]);

    const toggleOpen = () => {
        if (!open && containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            setDropUp(spaceBelow < 340 && rect.top > spaceBelow);

            const popoverW = Math.min(296, window.innerWidth - 32);
            const desiredLeft = align === 'right' ? rect.right - popoverW : rect.left;
            const clampedScreenLeft = Math.max(16, Math.min(desiredLeft, window.innerWidth - 16 - popoverW));
            setOffsetLeftPx(Math.round(clampedScreenLeft - rect.left));
        }
        setOpen((prev) => !prev);
    };

    const handleTextChange = (e: ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value;
        let next = raw;
        const digits = raw.replace(/\D/g, '');
        if (/^\d+$/.test(raw.replace(/\//g, '')) && raw.length >= textInput.length) {
            if (digits.length <= 2) next = digits;
            else if (digits.length <= 4) next = `${digits.slice(0, 2)}/${digits.slice(2)}`;
            else next = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
        }

        setTextInput(next);
        e.target.setCustomValidity('');

        if (next.trim() === '') {
            onChange('');
            return;
        }

        const parsed = parseFlexibleDate(next);
        if (!parsed) {
            onChange('');
            return;
        }

        const iso = formatIsoDate(parsed);
        if (iso > effectiveMaxIso) {
            e.target.setCustomValidity('La fecha no puede ser posterior a hoy.');
            return;
        }
        onChange(iso);
        setViewYear(parsed.year);
        setViewMonth(parsed.month);
    };

    const handleSelectParts = (parts: DateParts) => {
        const iso = formatIsoDate(parts);
        if (iso > effectiveMaxIso) return;
        inputRef.current?.setCustomValidity('');
        setTextInput(formatDisplayDate(parts));
        setViewYear(parts.year);
        setViewMonth(parts.month);
        onChange(iso);
        setOpen(false);
    };

    const handleStepMonth = (delta: -1 | 1) => {
        const stepped = stepYearMonth(viewYear, viewMonth, delta, minYear, maxYear);
        setViewYear(stepped.year);
        setViewMonth(stepped.month);
    };

    return (
        <div ref={containerRef} className={cn('relative', className)}>
            <div
                className={cn(
                    'flex items-stretch transition-colors',
                    isDark
                        ? 'border border-white/15 bg-[#1B1B18] focus-within:border-[#C8DF2D]'
                        : 'border-2 border-[#0D0D0C] bg-[#F4F2EA] focus-within:shadow-[3px_3px_0px_0px_#C8DF2D]',
                )}
            >
                <input
                    ref={inputRef}
                    id={id}
                    type="text"
                    inputMode="numeric"
                    autoComplete="bday"
                    required={required}
                    value={textInput}
                    onChange={handleTextChange}
                    onBlur={(e) => {
                        if (textInput.trim() !== '' && !parseFlexibleDate(textInput)) {
                            e.target.setCustomValidity('Usa el formato dd/mm/aaaa.');
                        }
                    }}
                    placeholder={placeholder}
                    aria-label="Fecha de nacimiento (dd/mm/aaaa)"
                    className={cn(
                        'min-w-0 flex-1 bg-transparent px-3 text-sm focus:outline-hidden',
                        isDark
                            ? 'py-2.5 text-[#F4F2EA] placeholder:text-[#6B6961]'
                            : 'py-2 font-semibold tracking-wider text-[#0D0D0C] placeholder:font-normal placeholder:tracking-normal placeholder:text-[#78756C]',
                        inputClassName,
                    )}
                />
                <button
                    type="button"
                    onClick={toggleOpen}
                    aria-label="Abrir calendario"
                    aria-expanded={open}
                    className={cn(
                        'inline-flex shrink-0 cursor-pointer items-center justify-center px-3 text-[#C8DF2D] transition-colors',
                        isDark
                            ? 'border-l border-white/15 bg-[#161614] hover:bg-[#23231F]'
                            : 'border-l-2 border-[#0D0D0C] bg-[#0D0D0C] hover:bg-[#1E1E1B]',
                    )}
                >
                    <Calendar className="h-4 w-4" />
                </button>
            </div>

            {open && (
                <div
                    role="dialog"
                    aria-label="Calendario de fecha"
                    style={{ left: `${offsetLeftPx}px` }}
                    className={cn(
                        'anim-modal-in absolute z-[120] w-[min(296px,calc(100vw-2rem))] border-2 border-[#0D0D0C] bg-[#EAE8E0] p-3 text-[#0D0D0C] shadow-[6px_6px_0px_0px_#0D0D0C]',
                        dropUp ? 'bottom-full mb-2' : 'top-full mt-2',
                    )}
                >
                    <TapeStrip className="absolute -top-2 right-6 -rotate-2" />

                    <div className="mb-2.5 flex items-center justify-between gap-1.5 border border-[#0D0D0C] bg-[#0D0D0C] p-1.5 text-[#EAE8E0]">
                        <button
                            type="button"
                            onClick={() => handleStepMonth(-1)}
                            aria-label="Mes anterior"
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-[#EAE8E0]/25 text-[#EAE8E0] transition-colors hover:border-[#C8DF2D] hover:bg-[#C8DF2D] hover:text-[#0D0D0C]"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </button>

                        <div className="flex min-w-0 flex-1 items-center justify-center gap-1">
                            <select
                                aria-label="Mes"
                                value={viewMonth}
                                onChange={(e) => setViewMonth(Number(e.target.value))}
                                className="cursor-pointer border border-[#EAE8E0]/25 bg-[#181816] px-1.5 py-1 text-[11px] font-bold tracking-wider text-[#C8DF2D] uppercase focus:border-[#C8DF2D] focus:outline-hidden"
                            >
                                {MONTHS_ES.map((label, idx) => (
                                    <option key={label} value={idx + 1}>
                                        {label}
                                    </option>
                                ))}
                            </select>

                            <select
                                aria-label="Año"
                                value={viewYear}
                                onChange={(e) => setViewYear(Number(e.target.value))}
                                className="cursor-pointer border border-[#EAE8E0]/25 bg-[#181816] px-1.5 py-1 text-[11px] font-bold text-[#EAE8E0] focus:border-[#C8DF2D] focus:outline-hidden"
                            >
                                {yearOptions.map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <button
                            type="button"
                            onClick={() => handleStepMonth(1)}
                            aria-label="Mes siguiente"
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-[#EAE8E0]/25 text-[#EAE8E0] transition-colors hover:border-[#C8DF2D] hover:bg-[#C8DF2D] hover:text-[#0D0D0C]"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 border-b border-[#0D0D0C]/20 pb-1.5 text-center text-[10px] font-extrabold tracking-[0.14em] text-[#57564F] uppercase">
                        {WEEKDAYS_ES.map((w, idx) => (
                            <span key={`${w}-${idx}`}>{w}</span>
                        ))}
                    </div>

                    <div className="mt-1.5 grid grid-cols-7 gap-1">
                        {cells.map(({ parts, inCurrentMonth }) => {
                            const cellIso = formatIsoDate(parts);
                            const isSelected = cellIso === value;
                            const isToday = cellIso === todayIso;
                            const isDisabled = cellIso > effectiveMaxIso;

                            return (
                                <button
                                    key={cellIso}
                                    type="button"
                                    disabled={isDisabled}
                                    onClick={() => handleSelectParts(parts)}
                                    className={cn(
                                        'flex h-8 cursor-pointer items-center justify-center text-xs transition-colors',
                                        isSelected
                                            ? 'border-2 border-[#0D0D0C] bg-[#C8DF2D] font-extrabold text-[#0D0D0C] shadow-[2px_2px_0px_0px_#0D0D0C]'
                                            : isToday
                                              ? 'border border-[#0D0D0C] font-bold text-[#0D0D0C] hover:bg-[#0D0D0C] hover:text-[#C8DF2D]'
                                              : inCurrentMonth
                                                ? 'font-semibold text-[#0D0D0C] hover:bg-[#0D0D0C] hover:text-[#C8DF2D]'
                                                : 'text-[#57564F]/45 hover:bg-[#0D0D0C]/10',
                                        isDisabled && 'cursor-not-allowed opacity-30 hover:bg-transparent hover:text-inherit',
                                    )}
                                >
                                    {parts.day}
                                </button>
                            );
                        })}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between border-t border-[#0D0D0C]/20 pt-2 text-[10px] font-bold tracking-[0.12em] uppercase">
                        <button
                            type="button"
                            onClick={() => {
                                setTextInput('');
                                onChange('');
                                inputRef.current?.setCustomValidity('');
                            }}
                            className="cursor-pointer text-[#57564F] underline underline-offset-4 hover:text-[#0D0D0C]"
                        >
                            Borrar
                        </button>
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setViewYear(Math.max(minYear, today.year - 18));
                                    setViewMonth(today.month);
                                }}
                                className="cursor-pointer bg-[#0D0D0C] px-2 py-1 text-[#C8DF2D] hover:bg-[#1E1E1B]"
                            >
                                Ir a 18+
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSelectParts(today)}
                                className="cursor-pointer text-[#0D0D0C] underline underline-offset-4 hover:text-[#57564F]"
                            >
                                Hoy
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
