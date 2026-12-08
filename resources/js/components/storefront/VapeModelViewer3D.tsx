import { CAMERA_PRESETS, type CameraPresetKey, createVapeDeviceModel, disposeObject3D, type VapeModelBuildSpec } from '@/lib/vapeGeometry3d';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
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
        const roomEnv = new RoomEnvironment();
        const envRT = pmrem.fromScene(roomEnv, 0.04);
        scene.environment = envRT.texture;

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
        keyLight.position.set(2.8, 3.6, 3.2);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0xf6f9ff, 0.85);
        rimLight.position.set(-3.0, 2.2, -2.6);
        scene.add(rimLight);

        const fillLight = new THREE.HemisphereLight(0xffffff, 0xdedad0, 0.55);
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
        onReadyRef.current?.();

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
            roomEnv.dispose();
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
                    swapModel(createVapeDeviceModel(spec));
                },
            );
        } else {
            swapModel(createVapeDeviceModel(spec));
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
