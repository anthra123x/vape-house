declare namespace App {
    namespace Domains {
        namespace Cart {
            namespace DTOs {
                export type CartData = {
                    id: number;
                    items: App.Domains.Cart.DTOs.CartItemData[];
                    itemsCount: number;
                    subtotalCop: number;
                    discountCop: number;
                    taxRatePercent: number;
                    includedIvaCop: number;
                    freeShippingFromCoupon: boolean;
                    estimatedEarnablePoints: number;
                    appliedCoupon: App.Domains.Promotions.DTOs.CouponEvaluationData | null;
                    promotions: App.Domains.Promotions.DTOs.PromotionProgressData;
                };
                export type CartItemData = {
                    id: number;
                    variantId: number;
                    productId: number;
                    productName: string;
                    productSlug: string;
                    brandName: string;
                    flavor: string;
                    nicotineMg: number;
                    sku: string;
                    imagePath: string;
                    unitPriceCop: number;
                    quantity: number;
                    lineTotalCop: number;
                    availableStock: number;
                };
            }
        }
        namespace Catalog {
            namespace DTOs {
                export type BrandData = {
                    id: number;
                    name: string;
                    slug: string;
                    originCountry: string | null;
                };
                export type CatalogFilterData = {
                    search: string | null;
                    category: string | null;
                    brand: string | null;
                    nicotine: number | null;
                    sort: string | null;
                };
                export type CategoryData = {
                    id: number;
                    name: string;
                    slug: string;
                    iconKey: string | null;
                    description: string | null;
                    sortOrder: number;
                    productsCount: number;
                };
                export type ProductCardData = {
                    id: number;
                    name: string;
                    slug: string;
                    tagline: string | null;
                    productType: App.Domains.Shared.Enums.ProductType;
                    brandName: string;
                    categoryName: string;
                    categorySlug: string;
                    puffsCount: number | null;
                    batteryMah: number | null;
                    capacityMl: number | null;
                    imagePath: string;
                    badgeText: string | null;
                    minPriceCop: number;
                    compareAtPriceCop: number | null;
                    totalStock: number;
                    defaultVariantId: number;
                    variants: App.Domains.Catalog.DTOs.ProductVariantData[];
                };
                export type ProductDetailData = {
                    card: App.Domains.Catalog.DTOs.ProductCardData;
                    description: string;
                    coilResistance: string | null;
                    galleryPaths: string[];
                };
                export type ProductVariantData = {
                    id: number;
                    sku: string;
                    flavor: string;
                    nicotineMg: number;
                    colorName: string | null;
                    colorHex: string | null;
                    priceCop: number;
                    compareAtPriceCop: number | null;
                    availableStock: number;
                };
            }
        }
        namespace Identity {
            namespace DTOs {
                export type UpsertAddressData = {
                    label: string;
                    recipientName: string;
                    phone: string;
                    department: string;
                    city: string;
                    addressLine: string;
                    neighborhood: string | null;
                    notes: string | null;
                    isDefault: boolean;
                };
                export type UserAddressData = {
                    id: number;
                    label: string;
                    recipientName: string;
                    phone: string;
                    department: string;
                    city: string;
                    addressLine: string;
                    neighborhood: string | null;
                    notes: string | null;
                    isDefault: boolean;
                };
            }
        }
        namespace Orders {
            namespace DTOs {
                export type OrderData = {
                    id: number;
                    orderNumber: string;
                    customerName: string;
                    customerEmail: string;
                    status: App.Domains.Shared.Enums.OrderStatus;
                    statusLabel: string;
                    paymentMethod: App.Domains.Shared.Enums.PaymentMethod;
                    paymentMethodLabel: string;
                    paymentStatus: App.Domains.Shared.Enums.PaymentStatus;
                    subtotalCop: number;
                    discountCop: number;
                    shippingCop: number;
                    taxRatePercent: number;
                    taxCop: number;
                    pointsRedeemed: number;
                    pointsDiscountCop: number;
                    pointsEarned: number;
                    totalCop: number;
                    couponCode: string | null;
                    shippingCarrier: string;
                    shippingZone: string;
                    shippingAddressSnapshot: Record<string, string | null>;
                    trackingCode: string | null;
                    documentType: string | null;
                    documentId: string | null;
                    notes: string | null;
                    createdAt: string;
                    paidAt: string | null;
                    items: App.Domains.Orders.DTOs.OrderItemData[];
                    cancelledAt: string | null;
                    cancellationReason: string | null;
                };
                export type OrderItemData = {
                    id: number;
                    productName: string;
                    variantLabel: string;
                    sku: string;
                    unitPriceCop: number;
                    quantity: number;
                    lineTotalCop: number;
                    isGift: boolean;
                };
                export type PlaceOrderInputData = {
                    idempotencyKey: string;
                    shippingRateId: number;
                    paymentMethod: App.Domains.Shared.Enums.PaymentMethod;
                    recipientName: string;
                    phone: string;
                    department: string;
                    city: string;
                    addressLine: string;
                    neighborhood: string | null;
                    notes: string | null;
                    birthDate: string | null;
                    pointsToRedeem: number;
                    saveAddress: boolean;
                    addressLabel: string | null;
                    documentType: string;
                    documentId: string | null;
                };
            }
        }
        namespace Payments {
            namespace DTOs {
                export type PaymentInitResultData = {
                    provider: string;
                    reference: string;
                    status: App.Domains.Shared.Enums.PaymentStatus;
                    redirectUrl: string | null;
                    instructions: string;
                    isSandbox: boolean;
                };
            }
        }
        namespace Promotions {
            namespace DTOs {
                export type CouponData = {
                    id: number;
                    code: string;
                    name: string;
                    description: string | null;
                    discountType: App.Domains.Shared.Enums.DiscountType;
                    discountValue: number;
                    minOrderCop: number;
                    maxDiscountCop: number | null;
                    maxUses: number | null;
                    usesCount: number;
                    requiresAccount: boolean;
                    isActive: boolean;
                    expiresAt: string | null;
                };
                export type CouponEvaluationData = {
                    couponId: number;
                    code: string;
                    name: string;
                    discountCop: number;
                    freeShipping: boolean;
                };
                export type GiftRuleData = {
                    id: number;
                    name: string;
                    description: string | null;
                    minOrderCop: number;
                    giftProductVariantId: number;
                    giftLabel: string;
                    variantName: string;
                    variantFlavor: string;
                    productImagePath: string;
                    requiresAccount: boolean;
                    isActive: boolean;
                };
                export type HomeCouponHighlightData = {
                    id: number;
                    code: string;
                    name: string;
                    minOrderCop: number;
                };
                export type HomeGiftHighlightData = {
                    id: number;
                    minOrderCop: number;
                    giftLabel: string;
                };
                export type LoyaltyTransactionData = {
                    id: number;
                    pointsDelta: number;
                    description: string;
                    createdAt: string;
                };
                export type PromotionProgressData = {
                    unlockedGifts: App.Domains.Promotions.DTOs.GiftRuleData[];
                    nextGift: App.Domains.Promotions.DTOs.GiftRuleData | null;
                    missingForNextGiftCop: number;
                    requiresAccountForNextGift: boolean;
                };
            }
        }
        namespace Shared {
            namespace Enums {
                export type DiscountType = 'percentage' | 'fixed_cop' | 'free_shipping';
                export type InventoryMovementType = 'in' | 'out' | 'reservation' | 'release' | 'adjustment';
                export type OrderStatus = 'pending_payment' | 'paid' | 'preparing' | 'shipped' | 'delivered' | 'cancelled';
                export type PaymentMethod = 'wompi_pse' | 'nequi_daviplata' | 'mercadopago' | 'contraentrega';
                export type PaymentStatus = 'pending' | 'approved' | 'rejected' | 'refunded';
                export type ProductType = 'disposable' | 'pod_system' | 'e_liquid' | 'accessory';
                export type UserRole = 'customer' | 'admin';
            }
        }
        namespace Shipping {
            namespace DTOs {
                export type HomeShippingHighlightData = {
                    rateId: number;
                    carrierName: string;
                    zoneName: string;
                    baseRateCop: number;
                    freeShippingThresholdCop: number | null;
                    estimatedDaysMin: number;
                    estimatedDaysMax: number;
                };
                export type ShippingQuoteData = {
                    rateId: number;
                    carrierName: string;
                    zoneName: string;
                    department: string | null;
                    city: string | null;
                    baseRateCop: number;
                    effectiveCostCop: number;
                    isFree: boolean;
                    freeShippingThresholdCop: number | null;
                    estimatedDaysMin: number;
                    estimatedDaysMax: number;
                    notes: string | null;
                };
                export type ShippingRateData = {
                    id: number;
                    carrierName: string;
                    zoneName: string;
                    department: string | null;
                    city: string | null;
                    baseRateCop: number;
                    freeShippingThresholdCop: number | null;
                    estimatedDaysMin: number;
                    estimatedDaysMax: number;
                    isActive: boolean;
                    notes: string | null;
                };
                export type UpsertShippingRateData = {
                    carrierName: string;
                    zoneName: string;
                    department: string | null;
                    city: string | null;
                    baseRateCop: number;
                    freeShippingThresholdCop: number | null;
                    estimatedDaysMin: number;
                    estimatedDaysMax: number;
                    isActive: boolean;
                    notes: string | null;
                };
            }
        }
    }
}
declare namespace Illuminate {
    export type CursorPaginator<TKey, TValue> = {
        data: TKey extends string ? Record<TKey, TValue> : TValue[];
        links: {
            url: string | null;
            label: string;
            active: boolean;
        }[];
        meta: {
            path: string;
            per_page: number;
            next_cursor: string | null;
            next_page_url: string | null;
            prev_cursor: string | null;
            prev_page_url: string | null;
        };
    };
    export type CursorPaginatorInterface<TKey, TValue> = Illuminate.CursorPaginator<TKey, TValue>;
    export type LengthAwarePaginator<TKey, TValue> = {
        data: TKey extends string ? Record<TKey, TValue> : TValue[];
        links: {
            url: string | null;
            label: string;
            active: boolean;
        }[];
        meta: {
            total: number;
            current_page: number;
            first_page_url: string;
            from: number | null;
            last_page: number;
            last_page_url: string;
            next_page_url: string | null;
            path: string;
            per_page: number;
            prev_page_url: string | null;
            to: number | null;
        };
    };
    export type LengthAwarePaginatorInterface<TKey, TValue> = Illuminate.LengthAwarePaginator<TKey, TValue>;
}
declare namespace Spatie {
    namespace LaravelData {
        export type CursorPaginatedDataCollection<TKey, TValue> = Illuminate.CursorPaginator<TKey, TValue>;
        export type PaginatedDataCollection<TKey, TValue> = Illuminate.LengthAwarePaginator<TKey, TValue>;
    }
}
