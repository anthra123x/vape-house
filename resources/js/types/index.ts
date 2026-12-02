import { LucideIcon } from 'lucide-react';

export interface StoreWhatsappConfig {
    enabled: boolean;
    number: string | null;
    display: string | null;
    defaultMessage: string;
    contactEmail: string;
}

export interface StoreConfig {
    brandName: string;
    brandTagline: string;
    currency: string;
    minAge: number;
    loyaltyPointValueCop: number;
    whatsapp: StoreWhatsappConfig;
}

export interface User {
    id: number;
    name: string;
    email: string;
    role: string;
    isAdmin: boolean;
    phone: string | null;
    loyalty_points: number;
    lifetime_spent_cop: number;
    age_verified_at: string | null;
    email_verified_at: string | null;
    has_password?: boolean;
    avatar?: string;
    [key: string]: unknown;
}

export interface Auth {
    user: User;
}

export interface FlashMessages {
    success?: string | null;
    error?: string | null;
}

export interface SharedData {
    name: string;
    quote?: { message: string; author: string };
    store: StoreConfig;
    auth: Auth;
    cart: App.Domains.Cart.DTOs.CartData;
    ageGateAccepted: boolean;
    flash: FlashMessages;
    [key: string]: unknown;
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}

export interface NavItem {
    title: string;
    url: string;
    icon?: LucideIcon | null;
    isActive?: boolean;
}
