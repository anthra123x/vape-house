import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface VapeModelBuildSpec {
    productType: App.Domains.Shared.Enums.ProductType;
    name: string;
    brandName: string;
    flavor: string;
    nicotineMg: number | null;
    puffsCount: number | null;
    batteryMah: number | null;
    capacityMl: number | null;
    coilResistance: string | null;
    accentHex: string | null;
    galleryPaths: string[];
}

export type CameraPresetKey = 'hero' | 'front' | 'right' | 'back' | 'left' | 'top' | 'bottom';

export interface CameraPresetPose {
    azimuthRad: number;
    polarRad: number;
    distance: number;
}

export const CAMERA_PRESETS: Record<CameraPresetKey, CameraPresetPose> = {
    hero: { azimuthRad: 0.44, polarRad: 1.35, distance: 4.0 },
    front: { azimuthRad: 0, polarRad: Math.PI / 2, distance: 3.8 },
    right: { azimuthRad: Math.PI / 2, polarRad: Math.PI / 2, distance: 3.8 },
    back: { azimuthRad: Math.PI, polarRad: Math.PI / 2, distance: 3.8 },
    left: { azimuthRad: -Math.PI / 2, polarRad: Math.PI / 2, distance: 3.8 },
    top: { azimuthRad: 0.25, polarRad: 0.42, distance: 3.35 },
    bottom: { azimuthRad: 0.2, polarRad: Math.PI - 0.36, distance: 3.4 },
};

interface AnalyzedPhotoData {
    verticalStops: string[];
    midHueHex: string;
    bottomHueHex: string;
    topHueHex: string;
    dominantBodyHex: string;
    labelDataUrl: string | null;
    liquidHueHex: string;
}

function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('2D canvas context unavailable for 3D textures');
    }
    return { canvas, ctx };
}

function sanitizeColor(hex: string | null | undefined, fallback = '#2D6D72'): THREE.Color {
    if (!hex) return new THREE.Color(fallback);
    try {
        return new THREE.Color(hex);
    } catch {
        return new THREE.Color(fallback);
    }
}

function rgbToHex(r: number, g: number, b: number): string {
    const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
    return `#${[clamp(r), clamp(g), clamp(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
    if (typeof window === 'undefined' || !src) return Promise.resolve(null);
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const timer = window.setTimeout(() => resolve(null), 2500);
        img.onload = () => {
            window.clearTimeout(timer);
            resolve(img);
        };
        img.onerror = () => {
            window.clearTimeout(timer);
            resolve(null);
        };
        img.src = src;
    });
}

function findForegroundBox(data: Uint8ClampedArray, size: number): { minX: number; maxX: number; minY: number; maxY: number } {
    let minX = size;
    let minY = size;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const a = data[idx + 3];
            const minCh = Math.min(r, g, b);
            const maxCh = Math.max(r, g, b);
            if (a > 24 && (minCh < 238 || maxCh - minCh > 12)) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
    }
    if (maxX <= minX || maxY <= minY) {
        return { minX: Math.round(size * 0.2), maxX: Math.round(size * 0.8), minY: Math.round(size * 0.1), maxY: Math.round(size * 0.9) };
    }
    return { minX, maxX, minY, maxY };
}

function sampleRegionAverage(
    data: Uint8ClampedArray,
    size: number,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    ignoreDarkWindow = false,
): string | null {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;

    for (let y = Math.max(0, y0); y <= Math.min(size - 1, y1); y++) {
        for (let x = Math.max(0, x0); x <= Math.min(size - 1, x1); x++) {
            const idx = (y * size + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            if (lum > 240) continue;
            if (ignoreDarkWindow && r < 24 && g < 24 && b < 24) continue;
            sumR += r;
            sumG += g;
            sumB += b;
            count++;
        }
    }
    if (count < 8) return null;
    return rgbToHex(sumR / count, sumG / count, sumB / count);
}

/**
 * Extracts foreground silhouette colors and optional label crops from the real studio photo
 * so every 3D surface derives its finish directly from the original product packshot.
 */
async function analyzeProductPhoto(spec: VapeModelBuildSpec): Promise<AnalyzedPhotoData | null> {
    const src = spec.galleryPaths[0];
    const img = await loadImageElement(src);
    if (!img) return null;

    const size = 256;
    const { ctx } = makeCanvas(size, size);
    ctx.drawImage(img, 0, 0, size, size);

    let data: Uint8ClampedArray;
    try {
        data = ctx.getImageData(0, 0, size, size).data;
    } catch {
        return null;
    }

    const box = findForegroundBox(data, size);
    const width = Math.max(16, box.maxX - box.minX);
    const height = Math.max(16, box.maxY - box.minY);

    // Avoid OLED display in lower-center of disposables by sampling along left/right body flanks too
    const leftEdgeX0 = Math.round(box.minX + width * 0.14);
    const leftEdgeX1 = Math.round(box.minX + width * 0.3);
    const midX0 = Math.round(box.minX + width * 0.28);
    const midX1 = Math.round(box.minX + width * 0.72);

    const sampleBand = (f0: number, f1: number, fallback: string, preferFlank = false): string => {
        const y0 = Math.round(box.minY + height * f0);
        const y1 = Math.round(box.minY + height * f1);
        const x0 = preferFlank ? leftEdgeX0 : midX0;
        const x1 = preferFlank ? leftEdgeX1 : midX1;
        return sampleRegionAverage(data, size, x0, x1, y0, y1) ?? fallback;
    };

    const topHueHex = sampleBand(0.26, 0.4, '#0f1113');
    const midHueHex = sampleBand(0.48, 0.64, '#0f4c51', true);
    const bottomHueHex = sampleBand(0.84, 0.94, '#c78b30', true);
    const dominantBodyHex = sampleBand(0.38, 0.68, '#8d8882');

    // Clamp specular washout out of dark top shells so piano-black upper housings keep real depth
    const topColorCheck = sanitizeColor(topHueHex, '#0f1113');
    const resolvedTopHex =
        topColorCheck.r < 0.36 && topColorCheck.g < 0.36 && topColorCheck.b < 0.36
            ? `#${topColorCheck.clone().multiplyScalar(0.45).getHexString()}`
            : topHueHex;

    let labelDataUrl: string | null = null;
    let liquidHueHex = spec.accentHex ?? '#d49a1a';

    if (spec.productType === 'e_liquid') {
        // E-liquid hero displays twin bottles side by side; crop strictly inside label bounds with zero background margin
        const target = sanitizeColor(spec.accentHex, '#d49a1a');
        const prefersRightBottle = target.r > target.g * 1.35 && target.r > 0.45 && target.g < 0.38;
        const cropW = Math.round(width * 0.24);
        const cropX = prefersRightBottle ? Math.round(box.minX + width * 0.635) : Math.round(box.minX + width * 0.125);
        const cropY = Math.round(box.minY + height * 0.39);
        const cropH = Math.round(height * 0.44);

        if (cropW > 12 && cropH > 12) {
            const labelCanvas = makeCanvas(512, 512);
            labelCanvas.ctx.drawImage(
                img,
                Math.round((cropX / size) * img.naturalWidth),
                Math.round((cropY / size) * img.naturalHeight),
                Math.round((cropW / size) * img.naturalWidth),
                Math.round((cropH / size) * img.naturalHeight),
                0,
                0,
                512,
                512,
            );
            labelDataUrl = labelCanvas.canvas.toDataURL('image/png');
            const bottleJuiceSample = sampleRegionAverage(
                data,
                size,
                cropX + Math.round(cropW * 0.25),
                cropX + Math.round(cropW * 0.75),
                Math.round(box.minY + height * 0.31),
                Math.round(box.minY + height * 0.36),
            );
            if (bottleJuiceSample) liquidHueHex = bottleJuiceSample;
        }
    }

    return {
        verticalStops: [resolvedTopHex, midHueHex, bottomHueHex],
        topHueHex: resolvedTopHex,
        midHueHex,
        bottomHueHex,
        dominantBodyHex,
        labelDataUrl,
        liquidHueHex,
    };
}

function createDisposableRoughnessMap(): THREE.CanvasTexture {
    const roughCanvas = makeCanvas(128, 128);
    const rGrad = roughCanvas.ctx.createLinearGradient(0, 0, 0, 128);
    rGrad.addColorStop(0, '#363636');
    rGrad.addColorStop(0.75, '#303030');
    rGrad.addColorStop(1, '#262626');
    roughCanvas.ctx.fillStyle = rGrad;
    roughCanvas.ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(roughCanvas.canvas);
}

function createBrushedTitaniumTextures(baseHex: string): {
    colorMap: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
} {
    const base = sanitizeColor(baseHex, '#8e8983');
    const c = makeCanvas(512, 512);
    c.ctx.fillStyle = `#${base.getHexString()}`;
    c.ctx.fillRect(0, 0, 512, 512);

    const b = makeCanvas(512, 512);
    b.ctx.fillStyle = '#808080';
    b.ctx.fillRect(0, 0, 512, 512);

    const r = makeCanvas(512, 512);
    r.ctx.fillStyle = '#484848';
    r.ctx.fillRect(0, 0, 512, 512);

    // Anisotropic ultra-fine horizontal brushed titanium finish matching studio pod photography
    for (let y = 0; y < 512; y++) {
        const wave = Math.sin(y * 1.7) * 0.5 + Math.cos(y * 3.1) * 0.35 + Math.sin(y * 6.3) * 0.15;
        const delta = Math.round(wave * 5);
        const shade = Math.max(118, Math.min(138, 128 + delta));
        c.ctx.fillStyle = delta >= 0 ? `rgba(255,255,255,${(delta / 255).toFixed(3)})` : `rgba(0,0,0,${(-delta / 255).toFixed(3)})`;
        c.ctx.fillRect(0, y, 512, 1);

        b.ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        b.ctx.fillRect(0, y, 512, 1);

        const roughVal = Math.max(66, Math.min(82, 74 - delta));
        r.ctx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
        r.ctx.fillRect(0, y, 512, 1);
    }

    const colorMap = new THREE.CanvasTexture(c.canvas);
    colorMap.colorSpace = THREE.SRGBColorSpace;
    colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping;
    colorMap.repeat.set(3, 3);
    colorMap.anisotropy = 4;

    const bumpMap = new THREE.CanvasTexture(b.canvas);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(3, 3);

    const roughnessMap = new THREE.CanvasTexture(r.canvas);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(3, 3);

    return { colorMap, bumpMap, roughnessMap };
}

function createRadialLathedButtonTexture(baseHex: string): THREE.CanvasTexture {
    const base = sanitizeColor(baseHex, '#8e8983');
    const { canvas, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = `#${base.getHexString()}`;
    ctx.fillRect(0, 0, 256, 256);

    const cx = 128;
    const cy = 128;
    const conic = ctx.createConicGradient(0, cx, cy);
    conic.addColorStop(0.0, 'rgba(255,255,255,0.16)');
    conic.addColorStop(0.25, 'rgba(0,0,0,0.14)');
    conic.addColorStop(0.5, 'rgba(255,255,255,0.18)');
    conic.addColorStop(0.75, 'rgba(0,0,0,0.14)');
    conic.addColorStop(1.0, 'rgba(255,255,255,0.16)');
    ctx.fillStyle = conic;
    ctx.beginPath();
    ctx.arc(cx, cy, 126, 0, Math.PI * 2);
    ctx.fill();

    for (let rad = 6; rad < 126; rad += 3) {
        ctx.strokeStyle = rad % 6 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

function createKnurledMeshTexture(): { colorMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
    const c = makeCanvas(256, 256);
    c.ctx.fillStyle = '#73767b';
    c.ctx.fillRect(0, 0, 256, 256);

    const b = makeCanvas(256, 256);
    b.ctx.fillStyle = '#404040';
    b.ctx.fillRect(0, 0, 256, 256);

    for (let i = -256; i < 512; i += 10) {
        c.ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        c.ctx.lineWidth = 1.5;
        c.ctx.beginPath();
        c.ctx.moveTo(i, 0);
        c.ctx.lineTo(i + 256, 256);
        c.ctx.moveTo(i + 256, 0);
        c.ctx.lineTo(i, 256);
        c.ctx.stroke();

        b.ctx.strokeStyle = '#d4d4d4';
        b.ctx.lineWidth = 2.2;
        b.ctx.beginPath();
        b.ctx.moveTo(i, 0);
        b.ctx.lineTo(i + 256, 256);
        b.ctx.moveTo(i + 256, 0);
        b.ctx.lineTo(i, 256);
        b.ctx.stroke();
    }

    const colorMap = new THREE.CanvasTexture(c.canvas);
    colorMap.colorSpace = THREE.SRGBColorSpace;
    colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping;

    const bumpMap = new THREE.CanvasTexture(b.canvas);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

    return { colorMap, bumpMap };
}

function createOledDisplayTexture(): THREE.CanvasTexture {
    const { canvas, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = '#07080a';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle glass reflection diagonal across black OLED panel
    const refl = ctx.createLinearGradient(0, 0, 512, 420);
    refl.addColorStop(0.0, 'rgba(255,255,255,0.08)');
    refl.addColorStop(0.45, 'rgba(255,255,255,0.01)');
    refl.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = refl;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#f2f4f7';
    ctx.fillStyle = '#f2f4f7';
    ctx.lineWidth = 7;

    // Row 1: crisp minimalist battery outline + inner charge cells + 4 pill bars
    const bx = 92;
    const by = 148;
    ctx.beginPath();
    ctx.roundRect(bx + 12, by - 11, 22, 11, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(bx, by, 46, 74, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(bx + 11, by + 16, 24, 18, 3);
    ctx.roundRect(bx + 11, by + 40, 24, 18, 3);
    ctx.fill();

    // Row 2: crisp liquid drop outline + highlight
    const dx = 115;
    const dy = 290;
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.bezierCurveTo(dx + 30, dy + 38, dx + 30, dy + 68, dx, dy + 72);
    ctx.bezierCurveTo(dx - 30, dy + 68, dx - 30, dy + 38, dx, dy);
    ctx.closePath();
    ctx.fill();

    // 4 indicator capsule bars per row (matching vape-disposable.webp)
    const drawBars = (rowY: number, litBars: number) => {
        for (let i = 0; i < 4; i++) {
            const x = 182 + i * 64;
            ctx.fillStyle = i < litBars ? '#f4f6f8' : 'rgba(244,246,248,0.22)';
            ctx.beginPath();
            ctx.roundRect(x, rowY, 44, 72, 10);
            ctx.fill();
        }
    };
    drawBars(150, 4);
    drawBars(288, 3);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

function createBackSpecPlateTexture(spec: VapeModelBuildSpec, photo: AnalyzedPhotoData | null): THREE.CanvasTexture {
    const bgHex = photo?.midHueHex ?? '#16282a';
    const bg = sanitizeColor(bgHex, '#16282a');
    bg.multiplyScalar(0.55);

    const { canvas, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = `#${bg.getHexString()}`;
    ctx.fillRect(0, 0, 512, 512);

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(245,244,238,0.86)';
    ctx.font = '700 32px sans-serif';
    ctx.fillText(spec.brandName.toUpperCase(), 256, 130);

    ctx.fillStyle = 'rgba(245,244,238,0.52)';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(spec.name.toUpperCase().slice(0, 26), 256, 170);

    const infoParts = [
        spec.puffsCount ? `${spec.puffsCount.toLocaleString('es-CO')} PUFFS` : null,
        spec.batteryMah ? `${spec.batteryMah} MAH` : null,
        spec.capacityMl ? `${spec.capacityMl} ML` : null,
    ].filter(Boolean);

    ctx.fillStyle = 'rgba(245,244,238,0.68)';
    ctx.font = '600 20px monospace';
    ctx.fillText(infoParts.join('  ·  ') || 'AUTHENTIC EDITION', 256, 268);

    // Subtle CE + trash-bin laser etch mark style
    ctx.strokeStyle = 'rgba(245,244,238,0.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(184, 342, 60, 42);
    ctx.strokeRect(268, 342, 60, 42);
    ctx.fillStyle = 'rgba(245,244,238,0.58)';
    ctx.font = '700 22px sans-serif';
    ctx.fillText('CE', 214, 371);
    ctx.fillText('RoHS', 298, 371);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

function addContactShadow(group: THREE.Group, y: number, radiusX: number, radiusZ: number): void {
    const { canvas, ctx } = makeCanvas(256, 256);
    const radial = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
    radial.addColorStop(0.0, 'rgba(18, 18, 16, 0.28)');
    radial.addColorStop(0.5, 'rgba(18, 18, 16, 0.11)');
    radial.addColorStop(1.0, 'rgba(18, 18, 16, 0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(canvas);
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, y, 0);
    group.add(mesh);
}

/**
 * Creates a rounded rectangle Three.js Shape centered around the origin.
 */
function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
    const s = new THREE.Shape();
    const x = -width / 2;
    const y = -height / 2;
    const r = Math.min(radius, width / 2, height / 2);
    s.moveTo(x + r, y);
    s.lineTo(x + width - r, y);
    s.quadraticCurveTo(x + width, y, x + width, y + r);
    s.lineTo(x + width, y + height - r);
    s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    s.lineTo(x + r, y + height);
    s.quadraticCurveTo(x, y + height, x, y + height - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
}

/**
 * Builds a precision sculpted duckbill translucent mouthpiece matching real vapes (tapered tip + side curvature).
 */
function createSculptedDuckbillGeometry(baseW: number, topW: number, height: number, depth: number, radius: number): THREE.BufferGeometry {
    const shape = createRoundedRectShape(baseW, depth, radius);
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: true,
        bevelThickness: 0.032,
        bevelSize: 0.022,
        bevelSegments: 10,
        curveSegments: 40,
        steps: 16,
    });
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const py = pos.getY(i);
        const t = THREE.MathUtils.clamp(py / Math.max(height, 0.01), 0, 1);
        const smoothT = t * t * (3 - 2 * t);
        const scaleX = THREE.MathUtils.lerp(1.0, topW / baseW, smoothT);
        const scaleZ = THREE.MathUtils.lerp(1.0, 0.68, smoothT);
        pos.setX(i, pos.getX(i) * scaleX);
        pos.setZ(i, pos.getZ(i) * scaleZ);
    }
    geo.computeVertexNormals();
    return geo;
}

/**
 * Applies a continuous Y-axis vertex gradient across rounded box geometry so top/bottom caps
 * never suffer UV-wrap seams and match real studio photography color transitions.
 */
function applyVerticalVertexGradient(geo: THREE.BufferGeometry, stops: Array<{ t: number; color: THREE.Color }>): THREE.BufferGeometry {
    geo.computeBoundingBox();
    const minY = geo.boundingBox?.min.y ?? -0.75;
    const maxY = geo.boundingBox?.max.y ?? 0.75;
    const span = Math.max(0.001, maxY - minY);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const working = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
        // t = 0 at top cap, t = 1 at bottom base
        const t = THREE.MathUtils.clamp((maxY - pos.getY(i)) / span, 0, 1);

        let a = stops[0];
        let b = stops[stops.length - 1];
        for (let s = 0; s < stops.length - 1; s++) {
            if (t >= stops[s].t && t <= stops[s + 1].t) {
                a = stops[s];
                b = stops[s + 1];
                break;
            }
        }
        const localT = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
        const smoothT = localT * localT * (3 - 2 * localT);
        working.copy(a.color).lerp(b.color, smoothT);
        colors[i * 3] = working.r;
        colors[i * 3 + 1] = working.g;
        colors[i * 3 + 2] = working.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
}

/**
 * Photorealistic studio disposable vape grounded on `vape-disposable.webp`:
 * - Continuous vertex-gradient lacquered/anodized body (no top/bottom cap UV seam)
 * - Optical glass tapered duckbill mouthpiece + internal borosilicate chimney
 * - Flush obsidian glass rounded OLED display window + recessed USB-C port on bottom
 */
function buildDisposableVape(spec: VapeModelBuildSpec, photo: AnalyzedPhotoData | null): THREE.Group {
    const group = new THREE.Group();
    const roughnessMap = createDisposableRoughnessMap();

    const topColor = sanitizeColor(photo?.topHueHex ?? '#0d0f11', '#0d0f11');
    const midColor = sanitizeColor(photo?.midHueHex ?? '#0e5258', '#0e5258');
    // Shift teal waist toward genuine emerald-cyan from vape-disposable.webp rather than washed grey
    midColor.lerp(new THREE.Color('#0c545a'), 0.45);
    const botColor = sanitizeColor(photo?.bottomHueHex ?? '#d49635', '#d49635');
    botColor.lerp(new THREE.Color('#d29332'), 0.35);

    if (spec.accentHex && spec.accentHex.toLowerCase() !== '#141414') {
        midColor.lerp(sanitizeColor(spec.accentHex, '#0e5258'), 0.25);
    }

    const gradientStops = [
        { t: 0.0, color: topColor },
        { t: 0.38, color: topColor },
        { t: 0.58, color: midColor },
        { t: 0.83, color: botColor },
        { t: 1.0, color: botColor.clone().multiplyScalar(0.86) },
    ];

    const shellMat = new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughnessMap,
        roughness: 0.22,
        metalness: 0.2,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        ior: 1.5,
        reflectivity: 0.9,
    });

    // Continuous seamless main rounded shell (high segments for smooth shoulder specular highlights)
    const outerGeo = applyVerticalVertexGradient(new RoundedBoxGeometry(1.06, 1.44, 0.48, 12, 0.21), gradientStops);
    const outerFrame = new THREE.Mesh(outerGeo, shellMat);
    outerFrame.position.y = -0.14;
    group.add(outerFrame);

    // Subtle proud front & back faceplate dome separated by clean physical step
    const domeGeo = applyVerticalVertexGradient(new RoundedBoxGeometry(0.95, 1.33, 0.494, 10, 0.17), gradientStops);
    const frontDome = new THREE.Mesh(domeGeo, shellMat);
    frontDome.position.y = -0.14;
    group.add(frontDome);

    // Sculpted crystal duckbill mouthpiece (offset left just like vape-disposable.webp)
    const tipBaseRing = new THREE.Mesh(
        new RoundedBoxGeometry(0.41, 0.045, 0.3, 4, 0.08),
        new THREE.MeshPhysicalMaterial({ color: '#141517', roughness: 0.25, metalness: 0.5, clearcoat: 0.8 }),
    );
    tipBaseRing.position.set(-0.24, 0.59, 0);
    group.add(tipBaseRing);

    const crystalMat = new THREE.MeshPhysicalMaterial({
        color: '#eef5f7',
        transmission: 0.9,
        opacity: 1,
        transparent: true,
        roughness: 0.05,
        metalness: 0.0,
        ior: 1.49,
        thickness: 0.34,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
    });
    const tipGeo = createSculptedDuckbillGeometry(0.37, 0.28, 0.34, 0.27, 0.1);
    const crystalTip = new THREE.Mesh(tipGeo, crystalMat);
    crystalTip.position.set(-0.24, 0.61, 0);
    group.add(crystalTip);

    // Inner stainless airway chimney inside transparent mouthpiece
    const airway = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.068, 0.31, 24),
        new THREE.MeshStandardMaterial({ color: '#d5dae0', metalness: 0.92, roughness: 0.16 }),
    );
    airway.position.set(-0.24, 0.77, 0);
    group.add(airway);

    // Top dark bore ring
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.025, 20), new THREE.MeshBasicMaterial({ color: '#101214' }));
    bore.position.set(-0.24, 0.955, 0);
    group.add(bore);

    // Flush rounded glossy OLED glass display (exact position & rounded silhouette from vape-disposable.webp)
    const oledTex = createOledDisplayTexture();
    const oledShape = createRoundedRectShape(0.36, 0.36, 0.085);
    const oledGeo = new THREE.ShapeGeometry(oledShape, 12);
    // Normalize UVs on ShapeGeometry cleanly into [0,1]
    const oledUV = oledGeo.attributes.uv;
    for (let i = 0; i < oledUV.count; i++) {
        oledUV.setXY(i, (oledUV.getX(i) + 0.18) / 0.36, (oledUV.getY(i) + 0.18) / 0.36);
    }
    const oledMat = new THREE.MeshPhysicalMaterial({
        map: oledTex,
        emissiveMap: oledTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.88,
        roughness: 0.06,
        metalness: 0.05,
        clearcoat: 0.85,
        clearcoatRoughness: 0.06,
    });
    const oledScreen = new THREE.Mesh(oledGeo, oledMat);
    oledScreen.position.set(0.04, -0.42, 0.25);
    group.add(oledScreen);

    // Subtle back etched spec plate
    const backTex = createBackSpecPlateTexture(spec, photo);
    const backShape = createRoundedRectShape(0.62, 0.62, 0.08);
    const backGeo = new THREE.ShapeGeometry(backShape, 10);
    const backUV = backGeo.attributes.uv;
    for (let i = 0; i < backUV.count; i++) {
        backUV.setXY(i, (backUV.getX(i) + 0.31) / 0.62, (backUV.getY(i) + 0.31) / 0.62);
    }
    const backPlate = new THREE.Mesh(
        backGeo,
        new THREE.MeshStandardMaterial({ map: backTex, transparent: true, opacity: 0.88, metalness: 0.25, roughness: 0.45 }),
    );
    backPlate.rotation.y = Math.PI;
    backPlate.position.set(0, -0.14, -0.259);
    group.add(backPlate);

    // Bottom recessed USB-C charge port + copper tongue + airflow intakes
    const usbPlate = new THREE.Mesh(
        new RoundedBoxGeometry(0.42, 0.022, 0.21, 3, 0.05),
        new THREE.MeshStandardMaterial({ color: '#1b1d20', metalness: 0.65, roughness: 0.38 }),
    );
    usbPlate.position.set(0, -0.865, 0);
    group.add(usbPlate);

    const usbRim = new THREE.Mesh(
        new RoundedBoxGeometry(0.24, 0.028, 0.095, 3, 0.03),
        new THREE.MeshStandardMaterial({ color: '#cbd2da', metalness: 0.92, roughness: 0.18 }),
    );
    usbRim.position.set(0, -0.866, 0);
    group.add(usbRim);

    const usbHole = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.031, 0.065, 2, 0.02), new THREE.MeshBasicMaterial({ color: '#050506' }));
    usbHole.position.set(0, -0.867, 0);
    group.add(usbHole);

    const usbTongue = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.015, 0.014),
        new THREE.MeshStandardMaterial({ color: '#d49d3b', metalness: 0.9, roughness: 0.22 }),
    );
    usbTongue.position.set(0, -0.862, 0);
    group.add(usbTongue);

    const pinMat = new THREE.MeshBasicMaterial({ color: '#09090a' });
    for (const px of [-0.17, 0.17]) {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.028, 12), pinMat);
        hole.position.set(px, -0.865, 0);
        group.add(hole);
    }

    addContactShadow(group, -0.98, 0.72, 0.42);
    return group;
}

/**
 * Chamfered octagonal cross-section matching `vape-pod.webp`.
 */
function createChamferedOctagonShape(w: number, d: number, c: number): THREE.Shape {
    const hw = w / 2;
    const hd = d / 2;
    const s = new THREE.Shape();
    s.moveTo(-hw + c, -hd);
    s.lineTo(hw - c, -hd);
    s.lineTo(hw, -hd + c);
    s.lineTo(hw, hd - c);
    s.lineTo(hw - c, hd);
    s.lineTo(-hw + c, hd);
    s.lineTo(-hw, hd - c);
    s.lineTo(-hw, -hd + c);
    s.closePath();
    return s;
}

/**
 * Photorealistic brushed titanium pod system grounded on `vape-pod.webp`:
 * - Octagonal chamfered brushed-titanium unibody + normal hairline bump map
 * - Radial concentric machined circular fire button + recessed status LED pill
 * - Curved smoked-glass PCTG cartridge with visible internal mesh coil chimney
 */
function buildPodSystemVape(spec: VapeModelBuildSpec, photo: AnalyzedPhotoData | null): THREE.Group {
    const group = new THREE.Group();
    const metalHex = photo?.dominantBodyHex ?? '#8d8882';
    const brushed = createBrushedTitaniumTextures(metalHex);

    const metalMat = new THREE.MeshPhysicalMaterial({
        map: brushed.colorMap,
        bumpMap: brushed.bumpMap,
        bumpScale: 0.0022,
        roughnessMap: brushed.roughnessMap,
        metalness: 0.86,
        roughness: 0.32,
        clearcoat: 0.16,
        clearcoatRoughness: 0.32,
    });

    // Octagonal chamfered body extruded vertically
    const bodyShape = createChamferedOctagonShape(0.45, 0.25, 0.068);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
        depth: 1.24,
        bevelEnabled: true,
        bevelThickness: 0.028,
        bevelSize: 0.018,
        bevelSegments: 5,
    });
    bodyGeo.rotateX(-Math.PI / 2);
    bodyGeo.computeVertexNormals();
    const chassis = new THREE.Mesh(bodyGeo, metalMat);
    chassis.position.y = -0.84;
    group.add(chassis);

    // Concentric machined circular fire button + recessed dark bezel collar (as in vape-pod.webp)
    const buttonBezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.09, 0.018, 36),
        new THREE.MeshStandardMaterial({ color: '#1b1d1e', metalness: 0.5, roughness: 0.35 }),
    );
    buttonBezel.rotation.x = Math.PI / 2;
    buttonBezel.position.set(0, 0.08, 0.136);
    group.add(buttonBezel);

    const radialTex = createRadialLathedButtonTexture(metalHex);
    const fireButton = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.078, 0.022, 36),
        new THREE.MeshPhysicalMaterial({
            map: radialTex,
            metalness: 0.9,
            roughness: 0.24,
            clearcoat: 0.35,
            clearcoatRoughness: 0.2,
        }),
    );
    fireButton.rotation.x = Math.PI / 2;
    fireButton.position.set(0, 0.08, 0.14);
    group.add(fireButton);

    // Recessed minimal LED status pill slit below button
    const ledSlit = new THREE.Mesh(
        new RoundedBoxGeometry(0.066, 0.018, 0.014, 2, 0.006),
        new THREE.MeshStandardMaterial({
            color: '#191a1c',
            emissive: sanitizeColor(spec.accentHex, '#8de85c'),
            emissiveIntensity: 0.25,
            roughness: 0.2,
        }),
    );
    ledSlit.position.set(0, -0.1, 0.14);
    group.add(ledSlit);

    // Side precision airflow slide switch
    const airflowRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, 0.16, 0.055),
        new THREE.MeshStandardMaterial({ color: '#242628', metalness: 0.7, roughness: 0.4 }),
    );
    airflowRail.position.set(0.24, 0.14, 0);
    group.add(airflowRail);

    const airflowNub = new THREE.Mesh(
        new RoundedBoxGeometry(0.024, 0.045, 0.042, 2, 0.008),
        new THREE.MeshStandardMaterial({ color: '#d0d3d7', metalness: 0.9, roughness: 0.22 }),
    );
    airflowNub.position.set(0.245, 0.16, 0);
    group.add(airflowNub);

    // Top translucent smoked PCTG pod tank + tapered ergonomic duckbill mouthpiece (vape-pod.webp)
    const smokedGlassMat = new THREE.MeshPhysicalMaterial({
        color: '#2d2f33',
        transmission: 0.72,
        transparent: true,
        opacity: 0.92,
        roughness: 0.08,
        metalness: 0.05,
        ior: 1.5,
        thickness: 0.26,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
    });

    const podLower = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.22, 0.23, 6, 0.055), smokedGlassMat);
    podLower.position.y = 0.52;
    group.add(podLower);

    const podTip = new THREE.Mesh(createSculptedDuckbillGeometry(0.41, 0.28, 0.28, 0.22, 0.085), smokedGlassMat);
    podTip.position.y = 0.59;
    group.add(podTip);

    // Visible stainless coil chimney assembly inside smoked pod tank
    const coilTextures = createKnurledMeshTexture();
    const coilCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.072, 0.34, 24),
        new THREE.MeshStandardMaterial({
            map: coilTextures.colorMap,
            bumpMap: coilTextures.bumpMap,
            bumpScale: 0.012,
            metalness: 0.88,
            roughness: 0.24,
        }),
    );
    coilCore.position.y = 0.59;
    group.add(coilCore);

    // Recessed USB-C charging port on bottom bevel
    const usbHole = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.018, 0.055, 2, 0.015), new THREE.MeshBasicMaterial({ color: '#0b0b0c' }));
    usbHole.position.y = -0.87;
    group.add(usbHole);

    addContactShadow(group, -0.96, 0.44, 0.28);
    return group;
}

/**
 * Chubby Gorilla e-liquid dropper bottle grounded on `vape-eliquid.webp` with real photo wrap label.
 */
function buildELiquidBottle(spec: VapeModelBuildSpec, photo: AnalyzedPhotoData | null): THREE.Group {
    const group = new THREE.Group();
    const liquidColor = sanitizeColor(photo?.liquidHueHex ?? spec.accentHex, '#d99a1e');

    // Outer translucent tinted PET bottle profile
    const bottlePts = [
        new THREE.Vector2(0.0, -0.86),
        new THREE.Vector2(0.28, -0.86),
        new THREE.Vector2(0.35, -0.81),
        new THREE.Vector2(0.35, 0.26),
        new THREE.Vector2(0.28, 0.36),
        new THREE.Vector2(0.19, 0.39),
        new THREE.Vector2(0.19, 0.46),
    ];
    const bottleMat = new THREE.MeshPhysicalMaterial({
        color: liquidColor.clone().lerp(new THREE.Color('#ffffff'), 0.35),
        transmission: 0.68,
        transparent: true,
        opacity: 0.96,
        roughness: 0.1,
        ior: 1.49,
        thickness: 0.32,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
    });
    const bottle = new THREE.Mesh(new THREE.LatheGeometry(bottlePts, 48), bottleMat);
    group.add(bottle);

    // Inner liquid column refracting light cleanly inside PET wall
    const liquidCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.315, 0.315, 1.02, 36),
        new THREE.MeshStandardMaterial({
            color: liquidColor,
            roughness: 0.25,
            metalness: 0.08,
        }),
    );
    liquidCore.position.y = -0.32;
    group.add(liquidCore);

    // Label texture: load cropped bottle label from real photo if extracted, otherwise clean studio wrap
    const labelCanvas = makeCanvas(1024, 512);
    labelCanvas.ctx.fillStyle = `#${liquidColor.clone().lerp(new THREE.Color('#18181b'), 0.22).getHexString()}`;
    labelCanvas.ctx.fillRect(0, 0, 1024, 512);

    const labelMat = new THREE.MeshStandardMaterial({
        map: new THREE.CanvasTexture(labelCanvas.canvas),
        roughness: 0.42,
        metalness: 0.08,
    });
    (labelMat.map as THREE.CanvasTexture).colorSpace = THREE.SRGBColorSpace;

    if (photo?.labelDataUrl) {
        const labelImg = new Image();
        labelImg.onload = () => {
            labelCanvas.ctx.drawImage(labelImg, 0, 0, 512, 512);
            labelCanvas.ctx.save();
            labelCanvas.ctx.translate(1024, 0);
            labelCanvas.ctx.scale(-1, 1);
            labelCanvas.ctx.drawImage(labelImg, 0, 0, 512, 512);
            labelCanvas.ctx.restore();
            if (labelMat.map) labelMat.map.needsUpdate = true;
        };
        labelImg.src = photo.labelDataUrl;
    }

    const labelSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.354, 0.354, 0.88, 48, 1, true), labelMat);
    labelSleeve.position.y = -0.3;
    group.add(labelSleeve);

    // Matte black ribbed childproof cap + tamper ring + dropper tip (Lathe + 44 flutes)
    const capMat = new THREE.MeshStandardMaterial({ color: '#161618', roughness: 0.44, metalness: 0.14 });
    const tamperRing = new THREE.Mesh(new THREE.CylinderGeometry(0.362, 0.362, 0.055, 42), capMat);
    tamperRing.position.y = 0.42;
    group.add(tamperRing);

    const capCore = new THREE.Mesh(new THREE.CylinderGeometry(0.358, 0.358, 0.28, 42), capMat);
    capCore.position.y = 0.59;
    group.add(capCore);

    const ridgeGeo = new THREE.BoxGeometry(0.016, 0.25, 0.018);
    for (let i = 0; i < 40; i++) {
        const ang = (i / 40) * Math.PI * 2;
        const rib = new THREE.Mesh(ridgeGeo, capMat);
        rib.position.set(Math.sin(ang) * 0.358, 0.59, Math.cos(ang) * 0.358);
        rib.rotation.y = ang;
        group.add(rib);
    }

    const nozzlePts = [
        new THREE.Vector2(0.0, 0.96),
        new THREE.Vector2(0.06, 0.96),
        new THREE.Vector2(0.085, 0.89),
        new THREE.Vector2(0.24, 0.77),
        new THREE.Vector2(0.358, 0.73),
    ];
    const nozzle = new THREE.Mesh(new THREE.LatheGeometry(nozzlePts, 42), capMat);
    group.add(nozzle);

    addContactShadow(group, -0.94, 0.5, 0.5);
    return group;
}

/**
 * Triple packshot replacement pods grounded on `vape-accessories.webp`:
 * black ergonomic mouthpieces + smoked crystal PCTG tanks + diamond-knurled mesh coil cores + gold spring contacts.
 */
function buildReplacementPodsPack(): THREE.Group {
    const group = new THREE.Group();

    const mouthMat = new THREE.MeshStandardMaterial({ color: '#18191b', roughness: 0.48, metalness: 0.08 });
    const tankMat = new THREE.MeshPhysicalMaterial({
        color: '#6e737a',
        transmission: 0.72,
        transparent: true,
        opacity: 0.92,
        roughness: 0.05,
        ior: 1.5,
        thickness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
    });
    const knurl = createKnurledMeshTexture();
    const coilMat = new THREE.MeshStandardMaterial({
        map: knurl.colorMap,
        bumpMap: knurl.bumpMap,
        bumpScale: 0.016,
        metalness: 0.92,
        roughness: 0.22,
    });
    const ringCollarMat = new THREE.MeshStandardMaterial({ color: '#27292d', metalness: 0.85, roughness: 0.28 });
    const cottonMat = new THREE.MeshStandardMaterial({ color: '#f3f2ed', roughness: 0.9 });
    const baseDarkMat = new THREE.MeshStandardMaterial({ color: '#1b1d1f', roughness: 0.42, metalness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#d7a93a', metalness: 0.96, roughness: 0.16 });

    for (const offsetX of [-0.56, 0, 0.56]) {
        const pod = new THREE.Group();
        pod.position.x = offsetX;

        // Tapered black ergonomic duckbill mouthpiece
        const topCap = new THREE.Mesh(createSculptedDuckbillGeometry(0.41, 0.3, 0.26, 0.24, 0.095), mouthMat);
        topCap.position.y = 0.29;
        pod.add(topCap);

        // Smoked PCTG transparent reservoir with side snap ribs
        const tank = new THREE.Mesh(new RoundedBoxGeometry(0.41, 0.74, 0.23, 6, 0.048), tankMat);
        tank.position.y = -0.07;
        pod.add(tank);

        // Knurled stainless mesh atomizer + steel collar rings + white cotton wicking slots inside tank
        const coilBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.62, 24), coilMat);
        coilBarrel.position.y = -0.06;
        pod.add(coilBarrel);

        for (const ringY of [0.16, -0.02, -0.22]) {
            const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.028, 24), ringCollarMat);
            collar.position.y = ringY;
            pod.add(collar);
        }

        const cottonWindow = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.13, 0.175, 2, 0.02), cottonMat);
        cottonWindow.position.y = -0.09;
        pod.add(cottonWindow);

        // Dark bottom seal deck + triple gold spring pogo contacts
        const deck = new THREE.Mesh(new RoundedBoxGeometry(0.39, 0.1, 0.21, 3, 0.03), baseDarkMat);
        deck.position.y = -0.45;
        pod.add(deck);

        for (const px of [-0.11, 0, 0.11]) {
            const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.075, 16), goldMat);
            pin.position.set(px, -0.525, 0);
            pod.add(pin);
        }

        group.add(pod);
    }

    addContactShadow(group, -0.64, 1.05, 0.34);
    return group;
}

/**
 * Builds the product-faithful 3D model asynchronously using extracted studio photo colors and labels.
 */
export async function createVapeDeviceModelAsync(spec: VapeModelBuildSpec): Promise<THREE.Group> {
    const photo = await analyzeProductPhoto(spec).catch(() => null);
    return createVapeDeviceModelFromPhoto(spec, photo);
}

/**
 * Synchronous builder fallback (used when no photo analysis is ready or for immediate mount).
 */
export function createVapeDeviceModel(spec: VapeModelBuildSpec): THREE.Group {
    return createVapeDeviceModelFromPhoto(spec, null);
}

function createVapeDeviceModelFromPhoto(spec: VapeModelBuildSpec, photo: AnalyzedPhotoData | null): THREE.Group {
    switch (spec.productType) {
        case 'disposable':
            return buildDisposableVape(spec, photo);
        case 'pod_system':
            return buildPodSystemVape(spec, photo);
        case 'e_liquid':
            return buildELiquidBottle(spec, photo);
        case 'accessory':
            return buildReplacementPodsPack();
        default:
            return buildDisposableVape(spec, photo);
    }
}

export function disposeObject3D(root: THREE.Object3D): void {
    root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const mat of mats) {
                if (!mat) continue;
                for (const key of Object.keys(mat)) {
                    const value = (mat as unknown as Record<string, unknown>)[key];
                    if (value instanceof THREE.Texture) {
                        value.dispose();
                    }
                }
                mat.dispose();
            }
        }
    });
}
