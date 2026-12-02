export function formatCop(amountCop: number, withCurrency = true): string {
    const safeAmount = Number.isFinite(amountCop) ? Math.max(0, Math.round(amountCop)) : 0;
    const formatted = new Intl.NumberFormat('es-CO', {
        maximumFractionDigits: 0,
    }).format(safeAmount);

    return withCurrency ? `$${formatted} COP` : `$${formatted}`;
}
