import { Auth, SharedData } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';

interface HydratedSessionState {
    auth: Auth;
    cart: App.Domains.Cart.DTOs.CartData;
    ageGateAccepted: boolean;
    ageGateBlocked?: boolean;
}

interface StorefrontRuntimeContextValue {
    override: HydratedSessionState | null;
    hydratedFromClient: boolean;
}

const StorefrontRuntimeContext = createContext<StorefrontRuntimeContextValue | null>(null);

let csrfWarmPromise: Promise<void> | null = null;

export function hasClientCookie(name: string): boolean {
    if (typeof document === 'undefined' || !document.cookie) {
        return false;
    }

    const prefix = `${encodeURIComponent(name)}=`;
    return document.cookie.split(';').some((part) => part.trim().startsWith(prefix));
}

export async function ensureCsrfCookie(): Promise<void> {
    if (typeof window === 'undefined' || hasClientCookie('XSRF-TOKEN')) {
        return;
    }

    if (!csrfWarmPromise) {
        csrfWarmPromise = fetch('/storefront/csrf', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
        })
            .then(() => undefined)
            .catch(() => undefined)
            .finally(() => {
                csrfWarmPromise = null;
            });
    }

    await csrfWarmPromise;
}

export function StorefrontSessionProvider({ initialPublicCache, children }: { initialPublicCache: boolean; children: ReactNode }) {
    const [override, setOverride] = useState<HydratedSessionState | null>(null);
    const [hydratedFromClient, setHydratedFromClient] = useState(!initialPublicCache);

    useEffect(() => {
        let active = true;

        const hydrateContextIfNeeded = (isPublicCache: boolean) => {
            if (!isPublicCache) {
                setOverride(null);
                setHydratedFromClient(true);
                return;
            }

            if (!hasClientCookie('vaprz_has_state')) {
                setHydratedFromClient(true);
                return;
            }

            fetch('/storefront/context', {
                method: 'GET',
                credentials: 'same-origin',
                cache: 'no-store',
                headers: {
                    Accept: 'application/json',
                },
            })
                .then((res) => (res.ok ? res.json() : null))
                .then((payload: HydratedSessionState | null) => {
                    if (!active) return;
                    if (payload && payload.cart && payload.auth) {
                        setOverride(payload);
                    }
                    setHydratedFromClient(true);
                })
                .catch(() => {
                    if (active) setHydratedFromClient(true);
                });
        };

        hydrateContextIfNeeded(initialPublicCache);

        const removeNavigate = router.on('navigate', (event) => {
            const props = event.detail.page?.props as unknown as SharedData | undefined;
            if (!props) return;
            if (!props.publicStorefrontCache) {
                setOverride(null);
                setHydratedFromClient(true);
            }
        });

        const removeSuccess = router.on('success', (event) => {
            const props = event.detail.page?.props as unknown as SharedData | undefined;
            if (!props) return;
            if (!props.publicStorefrontCache) {
                setOverride(null);
                setHydratedFromClient(true);
            }
        });

        return () => {
            active = false;
            removeNavigate();
            removeSuccess();
        };
    }, [initialPublicCache]);

    const value = useMemo(
        () => ({
            override,
            hydratedFromClient,
        }),
        [override, hydratedFromClient],
    );

    return <StorefrontRuntimeContext.Provider value={value}>{children}</StorefrontRuntimeContext.Provider>;
}

export function useStorefrontSession() {
    const pageProps = usePage<SharedData>().props;
    const runtime = useContext(StorefrontRuntimeContext);

    if (!runtime || !runtime.override) {
        return {
            ...pageProps,
            hydratedFromClient: runtime ? runtime.hydratedFromClient : true,
        };
    }

    return {
        ...pageProps,
        auth: runtime.override.auth,
        cart: runtime.override.cart,
        ageGateAccepted: runtime.override.ageGateAccepted,
        ageGateBlocked: runtime.override.ageGateBlocked ?? false,
        hydratedFromClient: runtime.hydratedFromClient,
    };
}
