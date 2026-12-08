const CATEGORY_LABEL_MAP: Record<string, string> = {
    'pod systems': 'Equipos Pod',
    'sales & e-liquids': 'Sales y Líquidos',
    'accesorios & coils': 'Accesorios y Repuestos',
};

const BADGE_LABEL_MAP: Record<string, string> = {
    'top drop': 'MÁS VENDIDO',
    'pro kit': 'KIT PRO',
    'best seller': 'FAVORITO',
    '30ml salt': 'SAL 30ML',
    '15k puffs': '15K CALADAS',
    'pack x3': 'PAQUETE X3',
};

/**
 * Maps legacy seeded English category names to natural Spanish labels.
 */
export function localizeCategoryName(name: string): string {
    return CATEGORY_LABEL_MAP[name.trim().toLowerCase()] ?? name;
}

/**
 * Maps legacy seeded English badge labels to Spanish storefront badges.
 */
export function localizeBadgeText(badge: string | null | undefined): string | null {
    if (!badge) return null;
    return BADGE_LABEL_MAP[badge.trim().toLowerCase()] ?? badge;
}
