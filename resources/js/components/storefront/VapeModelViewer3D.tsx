import {
    CAMERA_PRESETS,
    type CameraPresetKey,
    createVapeDeviceModel,
    createVapeDeviceModelAsync,
    disposeObject3D,
    type VapeModelBuildSpec,
} from '@/lib/vapeGeometry3d';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface VapeModelViewer3DProps {
    spec: VapeModelBuildSpec;
    activePreset: CameraPresetKey;
    presetNonce: number;
    modelUrl?: string | null;
    onReady?: () => void;
    onFallback?: () => void;
}

/**
 * High-contrast photography light-tent scene converted via PMREM for sharp specular
 * highlights across brushed metals, optical glass mouthpieces, and lacquered shells.
 */
function createStudioSoftboxScene(): THREE.Scene {
    const env = new THREE.Scene();
    env.background = new THREE.Color('#191b1f');

    const panels: Array<{
        pos: [number, number, number];
        scale: [number, number, number];
        rotY: number;
        rotX: number;
        color: [number, number, number];
    }> = [
        // Balanced soft front fill reflector so brushed titanium front faces show bright metallic tone
        { pos: [0.0, 0.4, 6.2], scale: [9.5, 7.5, 0.2], rotY: 0, rotX: 0, color: [1.18, 1.17, 1.15] },
        // Tall vertical left softbox rim strip
        { pos: [-5.0, 0.8, 2.5], scale: [1.35, 10.0, 0.2], rotY: Math.PI / 3.2, rotX: 0, color: [3.6, 3.6, 3.55] },
        // Tall vertical right softbox specular strip
        { pos: [5.1, 0.9, 2.6], scale: [1.45, 10.0, 0.2], rotY: -Math.PI / 3.2, rotX: 0, color: [3.8, 3.72, 3.6] },
        // Narrow front-right accent strip for shoulder/glass catchlights
        { pos: [2.4, 2.8, 4.8], scale: [1.1, 5.2, 0.2], rotY: -Math.PI / 7, rotX: 0.35, color: [2.1, 2.1, 2.05] },
        // Rear rim separation strip
        { pos: [0.0, 2.4, -5.6], scale: [8.0, 3.2, 0.2], rotY: 0, rotX: 0.22, color: [2.8, 2.85, 3.0] },
        // Overhead diffused softbox key
        { pos: [0.0, 6.2, 1.2], scale: [6.0, 4.2, 0.2], rotY: 0, rotX: Math.PI / 2, color: [2.9, 2.88, 2.8] },
        // Neutral tabletop bounce card
        { pos: [0.0, -5.2, 0.0], scale: [10.0, 10.0, 0.2], rotY: 0, rotX: -Math.PI / 2, color: [0.95, 0.92, 0.88] },
    ];

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    for (const panel of panels) {
        const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(panel.color[0], panel.color[1], panel.color[2]) });
        const mesh = new THREE.Mesh(boxGeo, mat);
        mesh.position.set(...panel.pos);
        mesh.scale.set(...panel.scale);
        mesh.rotation.set(panel.rotX, panel.rotY, 0);
        env.add(mesh);
    }

    return env;
}

/**
 * Interactive 360° WebGL PBR viewer using Three.js OrbitControls + procedural studio lighting.
 * Lazy-loaded strictly client-side so SSR stays untouched and the main storefront bundle stays slim.
 */
export function VapeModelViewer3D({ spec, activePreset, presetNonce, modelUrl, onReady, onFallback }: VapeModelViewer3DProps) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const modelGroupRef = useRef<THREE.Group | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraControlRef = useRef<{
        camera: THREE.PerspectiveCamera;
        controls: OrbitControls;
        targetSpherical: THREE.Spherical | null;
    } | null>(null);

    const onReadyRef = useRef(onReady);
    const onFallbackRef = useRef(onFallback);
    useEffect(() => {
        onReadyRef.current = onReady;
        onFallbackRef.current = onFallback;
    }, [onReady, onFallback]);

    useEffect(() => {
        const container = mountRef.current;
        if (!container || typeof window === 'undefined') return;

        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        } catch {
            onFallbackRef.current?.();
            return;
        }

        const initialWidth = Math.max(container.clientWidth, 320);
        const initialHeight = Math.max(container.clientHeight, 260);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(initialWidth, initialHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.touchAction = 'none';
        container.innerHTML = '';
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        sceneRef.current = scene;

        const pmrem = new THREE.PMREMGenerator(renderer);
        const studioEnv = createStudioSoftboxScene();
        const envRT = pmrem.fromScene(studioEnv, 0.03);
        scene.environment = envRT.texture;
        disposeObject3D(studioEnv);

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
        keyLight.position.set(2.6, 3.8, 3.4);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0xf5f8ff, 0.95);
        rimLight.position.set(-3.2, 2.4, -2.8);
        scene.add(rimLight);

        const fillLight = new THREE.HemisphereLight(0xffffff, 0xe5e0d4, 0.55);
        scene.add(fillLight);

        const camera = new THREE.PerspectiveCamera(35, initialWidth / initialHeight, 0.1, 40);
        const pose = CAMERA_PRESETS.hero;
        const spherical = new THREE.Spherical(pose.distance, pose.polarRad, pose.azimuthRad);
        camera.position.setFromSpherical(spherical);
        camera.position.y += 0.04;
        camera.lookAt(0, 0.04, 0);

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.075;
        controls.enablePan = false;
        controls.minDistance = 1.65;
        controls.maxDistance = 5.2;
        controls.minPolarAngle = 0.18;
        controls.maxPolarAngle = Math.PI - 0.14;
        controls.rotateSpeed = 0.85;
        controls.zoomSpeed = 0.9;
        controls.target.set(0, 0.04, 0);
        controls.update();

        cameraControlRef.current = { camera, controls, targetSpherical: null };

        const handleControlStart = () => {
            if (cameraControlRef.current) {
                cameraControlRef.current.targetSpherical = null;
            }
        };
        controls.addEventListener('start', handleControlStart);

        const ro =
            typeof ResizeObserver !== 'undefined'
                ? new ResizeObserver((entries) => {
                      const entry = entries[0];
                      if (!entry) return;
                      const w = Math.max(200, entry.contentRect.width);
                      const h = Math.max(200, entry.contentRect.height);
                      camera.aspect = w / h;
                      camera.updateProjectionMatrix();
                      renderer.setSize(w, h);
                  })
                : null;
        ro?.observe(container);

        let rafId = 0;
        const currentSpherical = new THREE.Spherical();
        const offset = new THREE.Vector3();

        const animate = () => {
            rafId = requestAnimationFrame(animate);
            const ctrl = cameraControlRef.current;
            if (ctrl?.targetSpherical) {
                offset.copy(ctrl.camera.position).sub(ctrl.controls.target);
                currentSpherical.setFromVector3(offset);

                let dTheta = ctrl.targetSpherical.theta - currentSpherical.theta;
                if (dTheta > Math.PI) dTheta -= Math.PI * 2;
                if (dTheta < -Math.PI) dTheta += Math.PI * 2;

                currentSpherical.theta += dTheta * 0.14;
                currentSpherical.phi += (ctrl.targetSpherical.phi - currentSpherical.phi) * 0.14;
                currentSpherical.radius += (ctrl.targetSpherical.radius - currentSpherical.radius) * 0.14;

                offset.setFromSpherical(currentSpherical);
                ctrl.camera.position.copy(ctrl.controls.target).add(offset);

                if (
                    Math.abs(dTheta) < 0.004 &&
                    Math.abs(ctrl.targetSpherical.phi - currentSpherical.phi) < 0.004 &&
                    Math.abs(ctrl.targetSpherical.radius - currentSpherical.radius) < 0.01
                ) {
                    ctrl.targetSpherical = null;
                }
            }
            controls.update();
            renderer.render(scene, camera);
        };

        rafId = requestAnimationFrame(animate);

        return () => {
            cancelAnimationFrame(rafId);
            controls.removeEventListener('start', handleControlStart);
            ro?.disconnect();
            controls.dispose();
            if (modelGroupRef.current) {
                scene.remove(modelGroupRef.current);
                disposeObject3D(modelGroupRef.current);
                modelGroupRef.current = null;
            }
            scene.environment = null;
            envRT.dispose();
            pmrem.dispose();
            renderer.dispose();
            renderer.domElement.remove();
            cameraControlRef.current = null;
            sceneRef.current = null;
        };
    }, []);

    useEffect(() => {
        const scene = sceneRef.current;
        if (!scene) return;
        let cancelled = false;

        const swapModel = (nextModel: THREE.Group) => {
            if (cancelled) {
                disposeObject3D(nextModel);
                return;
            }
            if (modelGroupRef.current) {
                scene.remove(modelGroupRef.current);
                disposeObject3D(modelGroupRef.current);
            }
            modelGroupRef.current = nextModel;
            scene.add(nextModel);
            onReadyRef.current?.();
        };

        if (modelUrl && /\.(glb|gltf)(\?.*)?$/i.test(modelUrl)) {
            const loader = new GLTFLoader();
            loader.load(
                modelUrl,
                (gltf) => {
                    const wrapper = new THREE.Group();
                    const model = gltf.scene;
                    const box = new THREE.Box3().setFromObject(model);
                    const size = box.getSize(new THREE.Vector3());
                    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
                    const scale = 2.0 / maxDim;
                    model.scale.setScalar(scale);
                    const center = box.getCenter(new THREE.Vector3()).multiplyScalar(scale);
                    model.position.sub(center);
                    wrapper.add(model);
                    swapModel(wrapper);
                },
                undefined,
                () => {
                    void createVapeDeviceModelAsync(spec)
                        .then(swapModel)
                        .catch(() => swapModel(createVapeDeviceModel(spec)));
                },
            );
        } else {
            void createVapeDeviceModelAsync(spec)
                .then(swapModel)
                .catch(() => swapModel(createVapeDeviceModel(spec)));
        }

        return () => {
            cancelled = true;
        };
    }, [spec, modelUrl]);

    useEffect(() => {
        const ctrl = cameraControlRef.current;
        if (!ctrl) return;
        const pose = CAMERA_PRESETS[activePreset] ?? CAMERA_PRESETS.hero;
        ctrl.targetSpherical = new THREE.Spherical(pose.distance, pose.polarRad, pose.azimuthRad);
    }, [activePreset, presetNonce]);

    return (
        <div
            ref={mountRef}
            onDoubleClick={() => {
                const ctrl = cameraControlRef.current;
                if (!ctrl) return;
                const pose = CAMERA_PRESETS.hero;
                ctrl.targetSpherical = new THREE.Spherical(pose.distance, pose.polarRad, pose.azimuthRad);
            }}
            className="h-full w-full cursor-grab active:cursor-grabbing"
            aria-label={`Visor 3D interactivo de ${spec.name}`}
        />
    );
}
