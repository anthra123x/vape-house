import '../css/app.css';

import { StorefrontSessionProvider } from '@/lib/storefrontContext';
import { createInertiaApp, router } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { route as routeFn } from 'ziggy-js';

declare global {
    const route: typeof routeFn;
}

type ZiggyConfig = Parameters<typeof routeFn>[3];

let cachedZiggyConfig: ZiggyConfig | undefined;

function syncGlobalRoute(ziggyProp: unknown): void {
    if (ziggyProp && typeof ziggyProp === 'object') {
        cachedZiggyConfig = ziggyProp as ZiggyConfig;
    }

    const activeConfig = cachedZiggyConfig;
    if (!activeConfig) {
        return;
    }

    const runtimeConfig =
        typeof window !== 'undefined'
            ? {
                  ...activeConfig,
                  location: new URL(window.location.href),
              }
            : activeConfig;

    (globalThis as unknown as Record<string, unknown>).route = (name?: string, params?: Parameters<typeof routeFn>[1], absolute?: boolean) =>
        routeFn(name as never, params as never, absolute, runtimeConfig);
}

const appName = (import.meta.env.VITE_APP_NAME || 'VAPRZ').replace(/\s+Bogot[aá]/iu, '').trim() || 'VAPRZ';

createInertiaApp({
    title: (title) => (title ? `${title} · ${appName}` : appName),
    resolve: (name) => resolvePageComponent(`./pages/${name}.tsx`, import.meta.glob('./pages/**/*.tsx')),
    setup({ el, App, props }) {
        const initialProps = props.initialPage?.props as { ziggy?: unknown; publicStorefrontCache?: boolean } | undefined;
        syncGlobalRoute(initialProps?.ziggy);

        router.on('navigate', (event) => syncGlobalRoute(event.detail.page?.props?.ziggy));
        router.on('success', (event) => syncGlobalRoute(event.detail.page?.props?.ziggy));

        const tree = (
            <StorefrontSessionProvider initialPublicCache={Boolean(initialProps?.publicStorefrontCache)}>
                <App {...props} />
            </StorefrontSessionProvider>
        );

        if (el.hasChildNodes()) {
            hydrateRoot(el, tree);
            return;
        }

        const root = createRoot(el);
        root.render(tree);
    },
    progress: {
        color: '#C8DF2D',
    },
});
