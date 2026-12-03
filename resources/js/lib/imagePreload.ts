import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

const decodedKeys = new Set<string>();
const inflightDecodes = new Map<string, Promise<void>>();
const decodeListeners = new Map<string, Set<() => void>>();

function normalizeImageKey(src?: string | null): string {
    if (!src) return '';
    if (typeof window === 'undefined') return src;
    try {
        const parsed = new URL(src, window.location.origin);
        return `${parsed.pathname}${parsed.search}`;
    } catch {
        return src;
    }
}

function markDecoded(key: string): void {
    if (!key) return;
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

export function isImageDecoded(src?: string | null): boolean {
    if (!src) return true;
    return decodedKeys.has(normalizeImageKey(src));
}

export function decodeImageElement(img: HTMLImageElement, fallbackSrc?: string | null): Promise<void> {
    const key = normalizeImageKey(img.currentSrc || img.getAttribute('src') || fallbackSrc);
    if (!key || decodedKeys.has(key)) return Promise.resolve();

    if (img.complete && img.naturalWidth > 0) {
        if (typeof img.decode === 'function') {
            return img
                .decode()
                .catch(() => {})
                .then(() => markDecoded(key));
        }
        markDecoded(key);
        return Promise.resolve();
    }

    return Promise.resolve();
}

export function preloadAndDecodeImage(src?: string | null): Promise<void> {
    if (typeof window === 'undefined' || !src) return Promise.resolve();
    const key = normalizeImageKey(src);
    if (!key || decodedKeys.has(key)) return Promise.resolve();

    const existing = inflightDecodes.get(key);
    if (existing) return existing;

    const promise = new Promise<void>((resolve) => {
        const img = new Image();
        img.decoding = 'async';

        const settle = () => {
            markDecoded(key);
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
        img.src = src;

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

    inflightDecodes.set(key, promise);
    return promise;
}

export function preloadImageBatch(srcs: Array<string | null | undefined>, { deferIdle = false } = {}): () => void {
    if (typeof window === 'undefined') return () => {};
    const unique = [...new Set(srcs.filter((s): s is string => Boolean(s)))];
    if (unique.length === 0) return () => {};

    const run = () => {
        for (const src of unique) {
            void preloadAndDecodeImage(src);
        }
    };

    if (!deferIdle) {
        run();
        return () => {};
    }

    const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
        const idleId = win.requestIdleCallback(run, { timeout: 120 });
        return () => win.cancelIdleCallback?.(idleId);
    }

    const timerId = window.setTimeout(run, 40);
    return () => window.clearTimeout(timerId);
}

export function useDecodedImage(src?: string | null): {
    imgRef: RefObject<HTMLImageElement | null>;
    ready: boolean;
    onLoad: () => void;
} {
    const imgRef = useRef<HTMLImageElement | null>(null);
    const [ready, setReady] = useState<boolean>(() => isImageDecoded(src));

    useEffect(() => {
        if (!src) {
            setReady(true);
            return;
        }
        const key = normalizeImageKey(src);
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
            void decodeImageElement(target, src).then(() => {
                if (!cancelled) {
                    setReady(true);
                }
            });
        }

        return () => {
            cancelled = true;
            unsub();
        };
    }, [src]);

    const onLoad = useCallback(() => {
        const target = imgRef.current;
        const key = normalizeImageKey(src);
        if (!target) {
            markDecoded(key);
            setReady(true);
            return;
        }
        if (target.complete && target.naturalWidth > 0) {
            void decodeImageElement(target, src).then(() => {
                setReady(true);
            });
            return;
        }
        markDecoded(key);
        setReady(true);
    }, [src]);

    return { imgRef, ready, onLoad };
}
