export interface AdminMetrics {
    totalRevenueCop: number;
    ordersCount: number;
    pendingOrdersCount: number;
    customersCount: number;
    productsCount: number;
}

export interface AdminVariantRow {
    id: number;
    label: string;
    sku: string;
    priceCop: number;
    stockQuantity: number;
}

export interface AdminProductRow {
    id: number;
    name: string;
    slug: string;
    imagePath: string;
    galleryPaths: string[];
}

export interface AdminOptionItem {
    value: string;
    label: string;
}

export type AdminTab = 'orders' | 'shipping' | 'promotions' | 'inventory';
