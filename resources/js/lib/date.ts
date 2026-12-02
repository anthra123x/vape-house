export interface DateParts {
    year: number;
    month: number; // 1-12
    day: number; // 1-31
}

export const MONTHS_ES = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
];

export const WEEKDAYS_ES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function daysInMonth(year: number, month: number): number {
    if (month === 2) {
        return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
    }

    return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

export function isValidDateParts(year: number, month: number, day: number): boolean {
    return year >= 1900 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

export function parseIsoDate(raw: string): DateParts | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    return isValidDateParts(year, month, day) ? { year, month, day } : null;
}

export function parseFlexibleDate(raw: string): DateParts | null {
    const iso = parseIsoDate(raw);
    if (iso) return iso;

    const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(raw.trim());
    if (!match) return null;
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);

    return isValidDateParts(year, month, day) ? { year, month, day } : null;
}

export function formatIsoDate({ year, month, day }: DateParts): string {
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatDisplayDate({ year, month, day }: DateParts): string {
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${String(year).padStart(4, '0')}`;
}

export function getTodayParts(): DateParts {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function stepYearMonth(year: number, month: number, delta: -1 | 1, minYear: number, maxYear: number): { year: number; month: number } {
    if (delta === -1) {
        if (month === 1) return year > minYear ? { year: year - 1, month: 12 } : { year, month };
        return { year, month: month - 1 };
    }
    if (month === 12) return year < maxYear ? { year: year + 1, month: 1 } : { year, month };
    return { year, month: month + 1 };
}

export function buildCalendarCells(viewYear: number, viewMonth: number): Array<{ parts: DateParts; inCurrentMonth: boolean }> {
    const firstWeekdaySun0 = new Date(viewYear, viewMonth - 1, 1).getDay();
    const leadingDays = (firstWeekdaySun0 + 6) % 7; // Monday = 0
    const prevMonth = viewMonth === 1 ? 12 : viewMonth - 1;
    const prevYear = viewMonth === 1 ? viewYear - 1 : viewYear;
    const prevMonthTotal = daysInMonth(prevYear, prevMonth);
    const currentTotal = daysInMonth(viewYear, viewMonth);

    const cells: Array<{ parts: DateParts; inCurrentMonth: boolean }> = [];

    for (let i = leadingDays - 1; i >= 0; i--) {
        cells.push({ parts: { year: prevYear, month: prevMonth, day: prevMonthTotal - i }, inCurrentMonth: false });
    }
    for (let day = 1; day <= currentTotal; day++) {
        cells.push({ parts: { year: viewYear, month: viewMonth, day }, inCurrentMonth: true });
    }
    const nextMonth = viewMonth === 12 ? 1 : viewMonth + 1;
    const nextYear = viewMonth === 12 ? viewYear + 1 : viewYear;
    let nextDay = 1;
    while (cells.length < 42) {
        cells.push({ parts: { year: nextYear, month: nextMonth, day: nextDay++ }, inCurrentMonth: false });
    }

    return cells;
}
