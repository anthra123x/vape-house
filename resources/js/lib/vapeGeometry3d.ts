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
    hero: { azimuthRad: 0.44, polarRad: 1.34, distance: 4.08 },
    front: { azimuthRad: 0, polarRad: Math.PI / 2, distance: 3.88 },
    right: { azimuthRad: Math.PI / 2, polarRad: Math.PI / 2, distance: 3.88 },
    back: { azimuthRad: Math.PI, polarRad: Math.PI / 2, distance: 3.88 },
    left: { azimuthRad: -Math.PI / 2, polarRad: Math.PI / 2, distance: 3.88 },
    top: { azimuthRad: 0.25, polarRad: 0.42, distance: 3.4 },
    bottom: { azimuthRad: 0.2, polarRad: Math.PI - 0.36, distance: 3.45 },
};

function sanitizeColor(hex: string | null | undefined, fallback = '#2D6D72'): THREE.Color {
    if (!hex) return new THREE.Color(fallback);
    try {
        return new THREE.Color(hex);
    } catch {
        return new THREE.Color(fallback);
    }
}

function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('2D context unavailable');
    }
    return { canvas, ctx };
}

function createStudioFloorShadowTexture(): THREE.CanvasTexture {
    const { canvas, ctx } = makeCanvas(256, 256);
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
    grad.addColorStop(0, 'rgba(13, 13, 12, 0.26)');
    grad.addColorStop(0.55, 'rgba(13, 13, 12, 0.09)');
    grad.addColorStop(1, 'rgba(13, 13, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createAnodizedBodyTexture(accentHex: string | null): THREE.CanvasTexture {
    const { canvas, ctx } = makeCanvas(512, 512);
    const accent = sanitizeColor(accentHex, '#2E767A');
    const midHex = `#${accent.getHexString()}`;
    const darkTint = accent.clone().multiplyScalar(0.32).getHexString();

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#121315');
    grad.addColorStop(0.32, `#${darkTint}`);
    grad.addColorStop(0.62, midHex);
    grad.addColorStop(0.88, '#c79348');
    grad.addColorStop(1, '#9d7130');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Fine vertical brushed-anodized grain
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let x = 0; x < 512; x += 4) {
        if ((x / 4) % 2 === 0) {
            ctx.fillRect(x, 0, 1, 512);
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createOledDisplayTexture(spec: VapeModelBuildSpec): THREE.CanvasTexture {
    const { canvas, ctx } = makeCanvas(320, 320);

    ctx.fillStyle = '#0B0C0E';
    ctx.fillRect(0, 0, 320, 320);

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 300, 300);

    // Battery row
    ctx.fillStyle = '#E6E8EB';
    ctx.strokeStyle = '#E6E8EB';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 48, 34, 52);
    ctx.fillRect(46, 40, 14, 8);
    ctx.fillStyle = '#C8DF2D';
    ctx.fillRect(43, 60, 20, 32);

    for (let i = 0; i < 4; i += 1) {
        ctx.fillStyle = '#F3F4F6';
        ctx.fillRect(96 + i * 44, 48, 28, 52);
    }

    // E-liquid row
    ctx.fillStyle = '#7FD4E6';
    ctx.beginPath();
    ctx.moveTo(53, 134);
    ctx.quadraticCurveTo(74, 165, 53, 186);
    ctx.quadraticCurveTo(32, 165, 53, 134);
    ctx.fill();

    for (let i = 0; i < 4; i += 1) {
        ctx.fillStyle = '#F3F4F6';
        ctx.fillRect(96 + i * 44, 136, 28, 52);
    }

    // Flavor & Puffs strip
    ctx.fillStyle = 'rgba(200, 223, 45, 0.16)';
    ctx.fillRect(28, 214, 264, 72);
    ctx.fillStyle = '#C8DF2D';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    const puffsText = spec.puffsCount ? `${spec.puffsCount.toLocaleString('es-CO')} PUFFS` : spec.brandName.toUpperCase();
    ctx.fillText(puffsText, 160, 245);

    ctx.fillStyle = '#EAE8E0';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(spec.flavor.slice(0, 20).toUpperCase(), 160, 273);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createBackSpecPlateTexture(spec: VapeModelBuildSpec): THREE.CanvasTexture {
    const { canvas, ctx } = makeCanvas(440, 600);
    ctx.fillStyle = '#121316';
    ctx.fillRect(0, 0, 440, 600);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 400, 560);

    ctx.fillStyle = '#EAE8E0';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(spec.brandName.toUpperCase(), 220, 118);

    ctx.fillStyle = '#C8DF2D';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(spec.name.slice(0, 24).toUpperCase(), 220, 162);

    ctx.strokeStyle = 'rgba(200, 223, 45, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 198);
    ctx.lineTo(376, 198);
    ctx.stroke();

    ctx.fillStyle = '#A6A49B';
    ctx.font = '600 18px sans-serif';
    const lines = [
        spec.puffsCount ? `CALADAS: ${spec.puffsCount.toLocaleString('es-CO')}` : null,
        spec.batteryMah ? `BATERÍA: ${spec.batteryMah} mAh` : null,
        spec.capacityMl ? `CAPACIDAD: ${spec.capacityMl} ml` : null,
        spec.coilResistance ? `COIL: ${spec.coilResistance}` : null,
        spec.nicotineMg !== null ? `NICOTINA: ${spec.nicotineMg} mg/ml` : null,
    ].filter(Boolean) as string[];

    lines.forEach((line, idx) => {
        ctx.fillText(line, 220, 256 + idx * 42);
    });

    ctx.fillStyle = '#78756C';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('18+ · USB-C 5V · VAPRZ COLOMBIA', 220, 530);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createBottleLabelTexture(spec: VapeModelBuildSpec): THREE.CanvasTexture {
    const { canvas, ctx } = makeCanvas(1024, 512);
    const accent = sanitizeColor(spec.accentHex, '#C8DF2D');
    const accentHex = `#${accent.getHexString()}`;

    ctx.fillStyle = '#141413';
    ctx.fillRect(0, 0, 1024, 512);

    // Geometric diagonal flavor panels wrapping the cylinder
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(420, 0);
    ctx.lineTo(260, 512);
    ctx.lineTo(0, 512);
    ctx.fill();

    ctx.fillStyle = '#C8DF2D';
    ctx.fillRect(0, 442, 1024, 24);

    ctx.fillStyle = '#F4F2EA';
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(spec.brandName.toUpperCase(), 540, 150);

    ctx.fillStyle = '#C8DF2D';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(spec.flavor.slice(0, 20).toUpperCase(), 540, 232);

    ctx.fillStyle = '#EAE8E0';
    ctx.font = 'bold 30px sans-serif';
    const meta = [spec.capacityMl ? `${spec.capacityMl} ML` : '30 ML', spec.nicotineMg !== null ? `${spec.nicotineMg} MG NIC SALT` : null]
        .filter(Boolean)
        .join(' · ');
    ctx.fillText(meta, 540, 315);

    ctx.fillStyle = '#A6A49B';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('ADVERTENCIA: CONTIENE NICOTINA (18+)', 540, 396);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
}

function addUsbCPortDetails(parent: THREE.Group, yPos: number): void {
    const recessGeo = new RoundedBoxGeometry(0.32, 0.03, 0.13, 3, 0.02);
    const recessMat = new THREE.MeshStandardMaterial({ color: 0x090909, roughness: 0.4, metalness: 0.8 });
    const recess = new THREE.Mesh(recessGeo, recessMat);
    recess.position.set(0, yPos, 0);
    parent.add(recess);

    const ringGeo = new RoundedBoxGeometry(0.35, 0.018, 0.155, 3, 0.02);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x8d8f94, roughness: 0.25, metalness: 0.92 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, yPos + 0.004, 0);
    parent.add(ring);

    const tongueGeo = new THREE.BoxGeometry(0.2, 0.018, 0.032);
    const tongueMat = new THREE.MeshStandardMaterial({ color: 0xc28a38, roughness: 0.35, metalness: 0.85 });
    const tongue = new THREE.Mesh(tongueGeo, tongueMat);
    tongue.position.set(0, yPos - 0.004, 0);
    parent.add(tongue);

    const holeGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.03, 16);
    for (const xOffset of [-0.28, 0.28]) {
        const hole = new THREE.Mesh(holeGeo, recessMat);
        hole.position.set(xOffset, yPos, 0);
        parent.add(hole);
    }
}

function attachPhotoPlaneIfPresent(
    parent: THREE.Group,
    imageUrl: string | undefined,
    w: number,
    h: number,
    pos: [number, number, number],
    rotY: number,
): void {
    if (!imageUrl) return;
    const loader = new THREE.TextureLoader();
    loader.load(
        imageUrl,
        (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            const mat = new THREE.MeshStandardMaterial({
                map: tex,
                roughness: 0.32,
                metalness: 0.1,
                transparent: true,
            });
            const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            plane.position.set(...pos);
            plane.rotation.y = rotY;
            parent.add(plane);
        },
        undefined,
        () => {},
    );
}

function buildDisposableDevice(spec: VapeModelBuildSpec): THREE.Group {
    const group = new THREE.Group();

    const bodyTex = createAnodizedBodyTexture(spec.accentHex);
    const bodyMat = new THREE.MeshPhysicalMaterial({
        map: bodyTex,
        metalness: 0.42,
        roughness: 0.26,
        clearcoat: 0.72,
        clearcoatRoughness: 0.14,
    });

    // Main ergonomic pill-shaped body
    const bodyGeo = new RoundedBoxGeometry(1.04, 1.56, 0.48, 8, 0.17);
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.y = -0.1;
    group.add(bodyMesh);

    // Top dark brushed collar ring
    const collarGeo = new RoundedBoxGeometry(0.42, 0.08, 0.24, 4, 0.04);
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, metalness: 0.85, roughness: 0.24 });
    const collarMesh = new THREE.Mesh(collarGeo, darkMetalMat);
    collarMesh.position.set(-0.18, 0.7, 0);
    group.add(collarMesh);

    // Crystal translucent ergonomic mouthpiece + inner stainless airway chimney
    const mouthGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xf4f6f8,
        transmission: 0.68,
        opacity: 0.9,
        transparent: true,
        roughness: 0.07,
        ior: 1.49,
        thickness: 0.24,
        clearcoat: 1,
    });
    const mouthGeo = new RoundedBoxGeometry(0.32, 0.42, 0.19, 6, 0.07);
    const mouthMesh = new THREE.Mesh(mouthGeo, mouthGlassMat);
    mouthMesh.position.set(-0.18, 0.91, 0);
    group.add(mouthMesh);

    const chimneyMat = new THREE.MeshStandardMaterial({ color: 0xbec4cc, metalness: 0.95, roughness: 0.18 });
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.36, 20), chimneyMat);
    chimney.position.set(-0.18, 0.88, 0);
    group.add(chimney);

    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0x0a0a0a }));
    bore.position.set(-0.18, 1.1, 0);
    group.add(bore);

    // Front OLED display frame + screen texture
    const bezelMesh = new THREE.Mesh(
        new RoundedBoxGeometry(0.46, 0.48, 0.03, 4, 0.035),
        new THREE.MeshStandardMaterial({ color: 0x090a0c, metalness: 0.6, roughness: 0.12 }),
    );
    bezelMesh.position.set(0, -0.22, 0.236);
    group.add(bezelMesh);

    const oledTex = createOledDisplayTexture(spec);
    const oledMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.42), new THREE.MeshBasicMaterial({ map: oledTex }));
    oledMesh.position.set(0, -0.22, 0.253);
    group.add(oledMesh);

    // Back specification plate (or back photo if uploaded)
    const backTex = createBackSpecPlateTexture(spec);
    const backPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.94),
        new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.32, metalness: 0.25 }),
    );
    backPlate.position.set(0, -0.1, -0.242);
    backPlate.rotation.y = Math.PI;
    group.add(backPlate);

    if (spec.galleryPaths[1]) {
        attachPhotoPlaneIfPresent(group, spec.galleryPaths[1], 0.34, 0.86, [0.523, -0.1, 0], Math.PI / 2);
    }
    if (spec.galleryPaths[2]) {
        attachPhotoPlaneIfPresent(group, spec.galleryPaths[2], 0.72, 1.12, [0, -0.1, -0.244], Math.PI);
    }
    if (spec.galleryPaths[3]) {
        attachPhotoPlaneIfPresent(group, spec.galleryPaths[3], 0.34, 0.86, [-0.523, -0.1, 0], -Math.PI / 2);
    }

    addUsbCPortDetails(group, -0.88);
    return group;
}

function buildPodSystemDevice(spec: VapeModelBuildSpec): THREE.Group {
    const group = new THREE.Group();
    const accent = sanitizeColor(spec.accentHex, '#8C9197');
    const brushedSilver = new THREE.Color('#9ea3aa').lerp(accent, 0.25);

    const alloyMat = new THREE.MeshPhysicalMaterial({
        color: brushedSilver,
        metalness: 0.86,
        roughness: 0.26,
        clearcoat: 0.35,
    });

    const chassis = new THREE.Mesh(new RoundedBoxGeometry(0.62, 1.5, 0.32, 6, 0.06), alloyMat);
    chassis.position.y = -0.2;
    group.add(chassis);

    // Machined front fire button + LED strip
    const btnBezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.04, 24),
        new THREE.MeshStandardMaterial({ color: 0x45484e, metalness: 0.9, roughness: 0.2 }),
    );
    btnBezel.rotation.x = Math.PI / 2;
    btnBezel.position.set(0, 0.16, 0.155);
    group.add(btnBezel);

    const btnCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.045, 24),
        new THREE.MeshStandardMaterial({ color: 0xc2c6cc, metalness: 0.95, roughness: 0.15 }),
    );
    btnCap.rotation.x = Math.PI / 2;
    btnCap.position.set(0, 0.16, 0.165);
    group.add(btnCap);

    const ledStrip = new THREE.Mesh(
        new RoundedBoxGeometry(0.14, 0.032, 0.02, 2, 0.01),
        new THREE.MeshBasicMaterial({ color: sanitizeColor(spec.accentHex, '#C8DF2D') }),
    );
    ledStrip.position.set(0, -0.06, 0.16);
    group.add(ledStrip);

    // Side airflow control switch
    const sliderTrack = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.26, 0.09), new THREE.MeshStandardMaterial({ color: 0x161719, roughness: 0.5 }));
    sliderTrack.position.set(0.312, 0.22, 0);
    group.add(sliderTrack);

    const sliderNub = new THREE.Mesh(
        new RoundedBoxGeometry(0.036, 0.08, 0.07, 2, 0.012),
        new THREE.MeshStandardMaterial({ color: 0xbfc3c9, metalness: 0.9, roughness: 0.2 }),
    );
    sliderNub.position.set(0.324, 0.25, 0);
    group.add(sliderNub);

    // Smoked translucent PCTG pod cartridge + visible internal coil
    const smokedPctg = new THREE.MeshPhysicalMaterial({
        color: 0x26292e,
        transmission: 0.58,
        opacity: 0.86,
        transparent: true,
        roughness: 0.1,
        ior: 1.5,
        thickness: 0.2,
    });
    const podBody = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.56, 0.28, 6, 0.06), smokedPctg);
    podBody.position.y = 0.78;
    group.add(podBody);

    const podTip = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.22, 0.18, 5, 0.06), smokedPctg);
    podTip.position.y = 1.08;
    group.add(podTip);

    const internalCoil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.44, 20),
        new THREE.MeshStandardMaterial({ color: 0xb6bbc2, metalness: 0.92, roughness: 0.22 }),
    );
    internalCoil.position.y = 0.76;
    group.add(internalCoil);

    // Back etched specs
    const backTex = createBackSpecPlateTexture(spec);
    const backPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46, 0.78),
        new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.35, metalness: 0.3 }),
    );
    backPlate.position.set(0, -0.22, -0.162);
    backPlate.rotation.y = Math.PI;
    group.add(backPlate);

    addUsbCPortDetails(group, -0.95);
    return group;
}

function buildELiquidBottle(spec: VapeModelBuildSpec): THREE.Group {
    const group = new THREE.Group();

    const profile: THREE.Vector2[] = [
        new THREE.Vector2(0.0, -0.98),
        new THREE.Vector2(0.44, -0.98),
        new THREE.Vector2(0.48, -0.92),
        new THREE.Vector2(0.48, 0.24),
        new THREE.Vector2(0.42, 0.42),
        new THREE.Vector2(0.22, 0.52),
        new THREE.Vector2(0.22, 0.68),
        new THREE.Vector2(0.18, 0.68),
    ];

    const bottleMat = new THREE.MeshPhysicalMaterial({
        color: 0x24211e,
        transmission: 0.48,
        opacity: 0.9,
        transparent: true,
        roughness: 0.15,
        clearcoat: 0.85,
        ior: 1.48,
    });
    const bottleMesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 36), bottleMat);
    group.add(bottleMesh);

    // Visible colored liquid fill inside
    const liquidColor = sanitizeColor(spec.accentHex, '#E09F2D');
    const liquidCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.43, 0.43, 0.96, 28),
        new THREE.MeshStandardMaterial({ color: liquidColor, roughness: 0.15, transparent: true, opacity: 0.85 }),
    );
    liquidCore.position.y = -0.36;
    group.add(liquidCore);

    // Wrapped label around bottle waist
    const labelTex = createBottleLabelTexture(spec);
    const labelMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.486, 0.486, 0.98, 40, 1, true),
        new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.35, metalness: 0.08 }),
    );
    labelMesh.position.y = -0.34;
    labelMesh.rotation.y = -Math.PI / 2;
    group.add(labelMesh);

    // Child-proof cap + fluted vertical grip ribs
    const capMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.38, metalness: 0.15 });
    const tamperRing = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.08, 28), capMat);
    tamperRing.position.y = 0.56;
    group.add(tamperRing);

    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.48, 28), capMat);
    capTop.position.y = 0.85;
    group.add(capTop);

    const ribGeo = new THREE.BoxGeometry(0.025, 0.44, 0.03);
    for (let i = 0; i < 18; i += 1) {
        const theta = (i / 18) * Math.PI * 2;
        const rib = new THREE.Mesh(ribGeo, capMat);
        rib.position.set(Math.cos(theta) * 0.258, 0.85, Math.sin(theta) * 0.258);
        rib.rotation.y = -theta;
        group.add(rib);
    }

    const capApex = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.06, 28), capMat);
    capApex.position.y = 1.11;
    group.add(capApex);

    return group;
}

function buildAccessoryPods(spec: VapeModelBuildSpec): THREE.Group {
    const group = new THREE.Group();
    const smokedPctg = new THREE.MeshPhysicalMaterial({
        color: 0x26292e,
        transmission: 0.62,
        opacity: 0.88,
        transparent: true,
        roughness: 0.09,
        ior: 1.5,
    });
    const coilMat = new THREE.MeshStandardMaterial({ color: 0xc2c6cc, metalness: 0.92, roughness: 0.2 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xdab254, metalness: 0.95, roughness: 0.18 });
    const gasketMat = new THREE.MeshStandardMaterial({ color: sanitizeColor(spec.accentHex, '#C8DF2D'), roughness: 0.45 });

    for (const xOffset of [-0.62, 0, 0.62]) {
        const pod = new THREE.Group();
        pod.position.x = xOffset;

        const shell = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.92, 0.26, 6, 0.05), smokedPctg);
        pod.add(shell);

        const tip = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.22, 0.17, 5, 0.05), smokedPctg);
        tip.position.y = 0.52;
        pod.add(tip);

        const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.64, 20), coilMat);
        coil.position.y = -0.05;
        pod.add(coil);

        const gasket = new THREE.Mesh(new RoundedBoxGeometry(0.43, 0.09, 0.23, 3, 0.02), gasketMat);
        gasket.position.y = -0.44;
        pod.add(gasket);

        for (const pinX of [-0.1, 0.1]) {
            const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 16), goldMat);
            pin.position.set(pinX, -0.495, 0);
            pod.add(pin);
        }

        group.add(pod);
    }

    return group;
}

const BUILDER_MAP: Record<App.Domains.Shared.Enums.ProductType, (spec: VapeModelBuildSpec) => THREE.Group> = {
    disposable: buildDisposableDevice,
    pod_system: buildPodSystemDevice,
    e_liquid: buildELiquidBottle,
    accessory: buildAccessoryPods,
};

export function createVapeDeviceModel(spec: VapeModelBuildSpec): THREE.Group {
    const root = new THREE.Group();
    const builder = BUILDER_MAP[spec.productType] ?? buildDisposableDevice;
    const device = builder(spec);
    root.add(device);

    const shadowPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 1.05),
        new THREE.MeshBasicMaterial({ map: createStudioFloorShadowTexture(), transparent: true, depthWrite: false }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.04;
    root.add(shadowPlane);

    return root;
}

export function disposeObject3D(root: THREE.Object3D): void {
    root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const mat of mats) {
                if (!mat) continue;
                for (const value of Object.values(mat)) {
                    if (value && typeof value === 'object' && 'isTexture' in value) {
                        (value as THREE.Texture).dispose();
                    }
                }
                mat.dispose();
            }
        }
    });
}
