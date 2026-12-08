import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

export const CARD_IMAGE_SIZES = '(max-width: 639px) calc(100vw - 2rem), (max-width: 1023px) 46vw, 440px';
export const SPOTLIGHT_IMAGE_SIZES = '(max-width: 1023px) calc(100vw - 2rem), 680px';
export const STUDIO_IMAGE_SIZES = '(max-width: 639px) calc(100vw - 3rem), 420px';
export const PRODUCT_HERO_IMAGE_SIZES = '(max-width: 1023px) calc(100vw - 2rem), 600px';

const RESPONSIVE_640W_MAP: Record<string, { w640: string; fullWidth: number }> = {
    '/images/products/vape-accessories.webp': { w640: '/images/products/vape-accessories-640w.webp', fullWidth: 960 },
    '/images/products/vape-disposable.webp': { w640: '/images/products/vape-disposable-640w.webp', fullWidth: 960 },
    '/images/products/vape-eliquid.webp': { w640: '/images/products/vape-eliquid-640w.webp', fullWidth: 960 },
    '/images/products/vape-pod.webp': { w640: '/images/products/vape-pod-640w.webp', fullWidth: 960 },
    '/images/collage/about-studio.webp': { w640: '/images/collage/about-studio-640w.webp', fullWidth: 800 },
};

export interface ImagePreloadItem {
    src: string | null | undefined;
    sizes?: string;
}

const decodedKeys = new Set<string>();
const inflightDecodes = new Map<string, Promise<void>>();
const decodeListeners = new Map<string, Set<() => void>>();

const PACKSHOT_CACHE_VERSION = 'v=2';

export function resolveStorefrontImageSrc(src: string): string {
    if (!src.startsWith('/images/products/') || src.includes('v=')) {
        return src;
    }
    const separator = src.includes('?') ? '&' : '?';
    return `${src}${separator}${PACKSHOT_CACHE_VERSION}`;
}

function normalizeImageKey(src?: string | null): string {
    if (!src) return '';
    if (typeof window === 'undefined') return src.split('?')[0] || src;
    try {
        const parsed = new URL(src, window.location.origin);
        return parsed.pathname;
    } catch {
        return src.split('?')[0] || src;
    }
}

function resolveLogicalKey(src?: string | null, sizes?: string): string {
    const norm = normalizeImageKey(src);
    if (!norm) return '';
    if (sizes && RESPONSIVE_640W_MAP[norm]) {
        return `${norm}|${sizes}`;
    }
    return norm;
}

export function buildResponsiveImageProps(src?: string | null, sizes?: string): { srcSet?: string; sizes?: string } {
    if (!src) return {};
    const resolvedFull = resolveStorefrontImageSrc(src);
    const entry = RESPONSIVE_640W_MAP[normalizeImageKey(src)];
    if (!entry) return {};
    const resolved640 = resolveStorefrontImageSrc(entry.w640);
    return {
        srcSet: `${resolved640} 640w, ${resolvedFull} ${entry.fullWidth}w`,
        sizes,
    };
}

function markDecodedKeys(keys: string[]): void {
    const unique = [...new Set(keys.filter(Boolean))];
    for (const key of unique) {
        decodedKeys.add(key);
        inflightDecodes.delete(key);
        const subs = decodeListeners.get(key);
        if (subs) {
            decodeListeners.delete(key);
            for (const cb of subs) {
                cb();
            }
        }
    }
}

function subscribeDecoded(key: string, cb: () => void): () => void {
    if (!key || decodedKeys.has(key)) return () => {};
    let subs = decodeListeners.get(key);
    if (!subs) {
        subs = new Set();
        decodeListeners.set(key, subs);
    }
    subs.add(cb);
    return () => {
        subs?.delete(cb);
        if (subs && subs.size === 0) {
            decodeListeners.delete(key);
        }
    };
}

export function isImageDecoded(src?: string | null, sizes?: string): boolean {
    if (!src) return true;
    const key = resolveLogicalKey(src, sizes);
    return decodedKeys.has(key);
}

export function decodeImageElement(img: HTMLImageElement, fallbackSrc?: string | null, sizes?: string): Promise<void> {
    const currentKey = normalizeImageKey(img.currentSrc || img.getAttribute('src') || fallbackSrc);
    const logicalKey = resolveLogicalKey(fallbackSrc ?? img.getAttribute('src'), sizes);
    if ((!currentKey && !logicalKey) || (logicalKey && decodedKeys.has(logicalKey))) return Promise.resolve();

    if (img.complete && img.naturalWidth > 0) {
        if (typeof img.decode === 'function') {
            return img
                .decode()
                .catch(() => {})
                .then(() => markDecodedKeys([currentKey, logicalKey]));
        }
        markDecodedKeys([currentKey, logicalKey]);
        return Promise.resolve();
    }

    return Promise.resolve();
}

export function preloadAndDecodeImage(src?: string | null, sizes?: string): Promise<void> {
    if (typeof window === 'undefined' || !src) return Promise.resolve();
    const logicalKey = resolveLogicalKey(src, sizes);
    if (!logicalKey || decodedKeys.has(logicalKey)) return Promise.resolve();

    const existing = inflightDecodes.get(logicalKey);
    if (existing) return existing;

    const promise = new Promise<void>((resolve) => {
        const img = new Image();
        img.decoding = 'async';

        const responsive = buildResponsiveImageProps(src, sizes);
        if (responsive.sizes) {
            img.sizes = responsive.sizes;
        }
        if (responsive.srcSet) {
            img.srcset = responsive.srcSet;
        }

        const settle = () => {
            const actualKey = normalizeImageKey(img.currentSrc || src);
            markDecodedKeys([logicalKey, actualKey]);
            resolve();
        };

        img.onload = () => {
            if (typeof img.decode === 'function') {
                img.decode()
                    .catch(() => {})
                    .finally(settle);
                return;
            }
            settle();
        };
        img.onerror = settle;
        img.src = resolveStorefrontImageSrc(src);

        if (img.complete && img.naturalWidth > 0) {
            if (typeof img.decode === 'function') {
                img.decode()
                    .catch(() => {})
                    .finally(settle);
            } else {
                settle();
            }
        }
    });

    inflightDecodes.set(logicalKey, promise);
    return promise;
}

export function preloadImageBatch(items: Array<string | null | undefined | ImagePreloadItem>, { deferIdle = false } = {}): () => void {
    if (typeof window === 'undefined') return () => {};

    const deduped = new Map<string, { src: string; sizes?: string }>();
    for (const entry of items) {
        const src = typeof entry === 'string' || entry == null ? entry : entry.src;
        const sizes = typeof entry === 'string' || entry == null ? undefined : entry.sizes;
        if (!src) continue;
        const key = resolveLogicalKey(src, sizes);
        if (key && !deduped.has(key)) {
            deduped.set(key, { src, sizes });
        }
    }

    if (deduped.size === 0) return () => {};

    const run = () => {
        for (const item of deduped.values()) {
            void preloadAndDecodeImage(item.src, item.sizes);
        }
    };

    if (!deferIdle) {
        run();
        return () => {};
    }

    let cancelled = false;
    let cleanupWait: (() => void) | undefined;

    const scheduleIdle = () => {
        if (cancelled) return;
        const win = window as Window & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
            cancelIdleCallback?: (id: number) => void;
        };

        if (typeof win.requestIdleCallback === 'function') {
            const idleId = win.requestIdleCallback(run, { timeout: 600 });
            cleanupWait = () => win.cancelIdleCallback?.(idleId);
            return;
        }

        const timerId = window.setTimeout(run, 150);
        cleanupWait = () => window.clearTimeout(timerId);
    };

    if (document.readyState === 'complete') {
        scheduleIdle();
    } else {
        const onLoad = () => scheduleIdle();
        window.addEventListener('load', onLoad, { once: true });
        cleanupWait = () => window.removeEventListener('load', onLoad);
    }

    return () => {
        cancelled = true;
        cleanupWait?.();
    };
}

export function useDecodedImage(
    src?: string | null,
    sizes?: string,
): {
    imgRef: RefObject<HTMLImageElement | null>;
    ready: boolean;
    onLoad: () => void;
} {
    const imgRef = useRef<HTMLImageElement | null>(null);
    const [ready, setReady] = useState<boolean>(() => isImageDecoded(src, sizes));

    useEffect(() => {
        if (!src) {
            setReady(true);
            return;
        }
        const key = resolveLogicalKey(src, sizes);
        if (decodedKeys.has(key)) {
            setReady(true);
            return;
        }

        let cancelled = false;
        setReady(false);

        const unsub = subscribeDecoded(key, () => {
            if (!cancelled) {
                setReady(true);
            }
        });

        const target = imgRef.current;
        if (target && target.complete && target.naturalWidth > 0) {
            void decodeImageElement(target, src, sizes).then(() => {
                if (!cancelled) {
                    setReady(true);
                }
            });
        }

        return () => {
            cancelled = true;
            unsub();
        };
    }, [src, sizes]);

    const onLoad = useCallback(() => {
        const target = imgRef.current;
        const logicalKey = resolveLogicalKey(src, sizes);
        if (!target) {
            markDecodedKeys([logicalKey]);
            setReady(true);
            return;
        }
        if (target.complete && target.naturalWidth > 0) {
            void decodeImageElement(target, src, sizes).then(() => {
                setReady(true);
            });
            return;
        }
        markDecodedKeys([logicalKey]);
        setReady(true);
    }, [src, sizes]);

    return { imgRef, ready, onLoad };
}
