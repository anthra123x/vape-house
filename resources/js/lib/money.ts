export function formatCop(amountCop: number, withCurrency = true): string {
    const safeAmount = Number.isFinite(amountCop) ? Math.max(0, Math.round(amountCop)) : 0;
    const formatted = new Intl.NumberFormat('es-CO', {
        maximumFractionDigits: 0,
    }).format(safeAmount);

    return withCurrency ? `$${formatted} COP` : `$${formatted}`;
}

export function splitIncludedIva(grossCop: number, ivaRate = 19): { baseCop: number; ivaCop: number; rate: number } {
    const safeGross = Number.isFinite(grossCop) ? Math.max(0, Math.round(grossCop)) : 0;
    const safeRate = Math.max(0, Math.min(50, Math.round(ivaRate)));

    if (safeRate === 0 || safeGross === 0) {
        return { baseCop: safeGross, ivaCop: 0, rate: safeRate };
    }

    const baseCop = Math.round((safeGross * 100) / (100 + safeRate));
    const ivaCop = Math.max(0, safeGross - baseCop);

    return { baseCop, ivaCop, rate: safeRate };
}
