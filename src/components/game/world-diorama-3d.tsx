"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ArrowRight, Check, Lock, Play, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useGameSound } from "@/components/game/sound-provider";
import type { AppLocale } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";

export interface WorldDioramaStop {
  id: string;
  position: number;
  title: string;
  subtitle?: string;
  xpReward: number;
  status: "locked" | "available" | "completed";
}

export interface WorldDioramaHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetCamera: () => void;
  focusStop: (stopId: string) => void;
}

interface WorldDiorama3DProps {
  stops: WorldDioramaStop[];
  selectedStopId: string | null;
  themeKey?: string;
  onSelectStop: (stop: WorldDioramaStop) => void;
  onLaunchMission: (stop: WorldDioramaStop) => void;
  onWebglFallback?: () => void;
}

const OBBY_RAINBOW = [
  0xff4d6d, // Vibrant Coral Red
  0xff9f1c, // Bright Tangerine
  0xffd600, // Sunny Yellow
  0x00d17f, // Roblox Green
  0x00a2ff, // Roblox Electric Blue
  0x9b51e0, // Vivid Purple
] as const;

function disposeSceneTree(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const mat = mesh.material;
    const list = Array.isArray(mat) ? mat : mat ? [mat] : [];
    for (const m of list) {
      materials.add(m);
      for (const val of Object.values(m as unknown as Record<string, unknown>)) {
        if (val instanceof THREE.Texture) textures.add(val);
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}

/**
 * Classic blocky Roblox-style toy tree (stacked vibrant green cubes on a clean tan trunk).
 */
function createRobloxTree(
  trunkMat: THREE.Material,
  leafMat1: THREE.Material,
  leafMat2: THREE.Material,
  scale = 1,
): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), trunkMat);
  trunk.position.y = 0.36;
  tree.add(trunk);

  const layer1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.95), leafMat1);
  layer1.position.y = 0.92;
  tree.add(layer1);

  const layer2 = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.48, 0.66), leafMat2);
  layer2.position.y = 1.38;
  tree.add(layer2);

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * Procedural blocky Roblox-style Bibo fallback (replaced seamlessly by `/models/bibo-robot.glb`).
 */
function createBlockyBibo(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x00a2ff, roughness: 0.28 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 0.25 });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.32), bodyMat);
  legs.position.y = 0.21;
  g.add(legs);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 0.4), bodyMat);
  torso.position.y = 0.72;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.54), headMat);
  head.position.y = 1.32;
  g.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.32, 0.08), visorMat);
  visor.position.set(0, 1.32, 0.26);
  g.add(visor);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.04), eyeMat);
  eyeL.position.set(-0.14, 1.34, 0.31);
  g.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.14;
  g.add(eyeR);

  const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), accentMat);
  antenna.position.y = 1.72;
  g.add(antenna);

  return g;
}

/**
 * Full-Screen Vibrant Roblox Obby 3D Floating World!
 * - Studded toy-plastic grass baseplate islands (bright emerald grass + sunny sky-blue/sand toy bases)
 * - Glowing Rainbow Obby floating stepping-stone bridges connecting every stage
 * - Iconic Roblox Electric-Blue SpawnLocation pad with 3D Bibo hopping on the active stage
 * - Bright Roblox Green completed pads with 3 spinning gold stars; frosty locked pads with gold locks
 * - Fun Roblox scenery: blocky trees, colorful toy rocket, spinning rainbow pinwheel windmill,
 *   bouncing Pet-Simulator-style cube buddies, and fluffy blocky clouds
 * - Crisp glossy white 3D-projected Callout Card with big Roblox Green `▶ PLAY` button
 */
export const WorldDiorama3D = forwardRef<WorldDioramaHandle, WorldDiorama3DProps>(
  function WorldDiorama3D(
    { stops, selectedStopId, themeKey = "valley", onSelectStop, onLaunchMission, onWebglFallback },
    ref,
  ) {
    const locale = useLocale() as AppLocale;
    const tMap = useTranslations("StoryMap");
    const tHub = useTranslations("StudentDashboard");
    const { play } = useGameSound();

    const mountRef = useRef<HTMLDivElement | null>(null);
    const calloutRef = useRef<HTMLDivElement | null>(null);
    const [webglFailed, setWebglFailed] = useState(false);

    const onSelectRef = useRef(onSelectStop);
    const onLaunchRef = useRef(onLaunchMission);
    const onFallbackRef = useRef(onWebglFallback);
    const playRef = useRef(play);
    const selectedIdRef = useRef<string | null>(selectedStopId);

    const cameraStateRef = useRef<{
      targetYaw: number;
      targetPitch: number;
      targetDistance: number;
      targetLookAt: THREE.Vector3;
      islandPositions: Map<string, THREE.Vector3>;
      requestRender: () => void;
      moveBiboToStop: (stopId: string, celebrate?: boolean) => void;
    }>({
      targetYaw: -0.22,
      targetPitch: 0.42,
      targetDistance: 13.5,
      targetLookAt: new THREE.Vector3(0, 0.6, 0),
      islandPositions: new Map<string, THREE.Vector3>(),
      requestRender: () => {},
      moveBiboToStop: () => {},
    });

    useEffect(() => {
      onSelectRef.current = onSelectStop;
      onLaunchRef.current = onLaunchMission;
      onFallbackRef.current = onWebglFallback;
      playRef.current = play;
      selectedIdRef.current = selectedStopId;

      const pos = selectedStopId
        ? cameraStateRef.current.islandPositions.get(selectedStopId)
        : undefined;
      if (pos) {
        cameraStateRef.current.targetLookAt.set(pos.x * 0.6, pos.y + 0.55, pos.z * 0.6);
        if (selectedStopId) {
          cameraStateRef.current.moveBiboToStop(selectedStopId, false);
        }
        cameraStateRef.current.requestRender();
      }
    }, [onSelectStop, onLaunchMission, onWebglFallback, play, selectedStopId]);

    useImperativeHandle(ref, () => ({
      zoomIn() {
        cameraStateRef.current.targetDistance = Math.max(
          8,
          cameraStateRef.current.targetDistance - 2.2,
        );
        cameraStateRef.current.requestRender();
      },
      zoomOut() {
        cameraStateRef.current.targetDistance = Math.min(
          22,
          cameraStateRef.current.targetDistance + 2.2,
        );
        cameraStateRef.current.requestRender();
      },
      resetCamera() {
        cameraStateRef.current.targetYaw = -0.22;
        cameraStateRef.current.targetPitch = 0.42;
        cameraStateRef.current.targetDistance = Math.max(12.2, stops.length * 2.1 + 7.2);
        cameraStateRef.current.targetLookAt.set(0, 0.6, 0);
        cameraStateRef.current.requestRender();
      },
      focusStop(stopId: string) {
        const pos = cameraStateRef.current.islandPositions.get(stopId);
        if (pos) {
          cameraStateRef.current.targetLookAt.set(pos.x * 0.65, pos.y + 0.55, pos.z * 0.65);
          cameraStateRef.current.moveBiboToStop(stopId, false);
          cameraStateRef.current.requestRender();
        }
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;
      if (container.clientWidth === 0 || container.clientHeight === 0) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        });
      } catch {
        queueMicrotask(() => {
          setWebglFailed(true);
          onFallbackRef.current?.();
        });
        return;
      }

      let disposed = false;
      const width = container.clientWidth || 1024;
      const height = container.clientHeight || 640;
      const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0xd4f1ff, 0.0085);

      // Soft vertex-colored sky atmosphere dome for subtle horizon depth while orbiting
      const skyGeo = new THREE.SphereGeometry(68, 24, 16);
      const skyPos = skyGeo.attributes.position;
      const skyColors = new Float32Array(skyPos.count * 3);
      const topColor = new THREE.Color(themeKey === "citadel" ? 0x3b82f6 : 0x2eb2ff);
      const midColor = new THREE.Color(0xa6e1ff);
      const lowColor = new THREE.Color(0xeaf8ff);
      const tmpColor = new THREE.Color();
      for (let i = 0; i < skyPos.count; i += 1) {
        const ny = THREE.MathUtils.clamp((skyPos.getY(i) + 18) / 68, 0, 1);
        if (ny > 0.48) {
          tmpColor.copy(midColor).lerp(topColor, (ny - 0.48) / 0.52);
        } else {
          tmpColor.copy(lowColor).lerp(midColor, ny / 0.48);
        }
        skyColors[i * 3] = tmpColor.r;
        skyColors[i * 3 + 1] = tmpColor.g;
        skyColors[i * 3 + 2] = tmpColor.b;
      }
      skyGeo.setAttribute("color", new THREE.BufferAttribute(skyColors, 3));
      const skyDome = new THREE.Mesh(
        skyGeo,
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
        }),
      );
      scene.add(skyDome);

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 140);

      // Bright sunny toy-plastic studio lighting with real soft sunlight shadows
      scene.add(new THREE.HemisphereLight(0xffffff, 0x7ec8f8, 1.25));
      const sun = new THREE.DirectionalLight(0xfffdf5, 2.05);
      sun.position.set(11, 20, 13);
      sun.castShadow = true;
      const shadowRes = window.innerWidth < 768 ? 512 : 1024;
      sun.shadow.mapSize.set(shadowRes, shadowRes);
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 48;
      sun.shadow.camera.left = -15;
      sun.shadow.camera.right = 15;
      sun.shadow.camera.top = 15;
      sun.shadow.camera.bottom = -15;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.03;
      scene.add(sun);

      const bounce = new THREE.DirectionalLight(0x88dcff, 0.85);
      bounce.position.set(-14, 10, -10);
      scene.add(bounce);

      const world = new THREE.Group();
      scene.add(world);

      // Clean, Vibrant Roblox Toy-Plastic Materials (ZERO muddy brown/rust!)
      const isCitadel = themeKey === "citadel";
      const grassTopMat = new THREE.MeshStandardMaterial({
        color: isCitadel ? 0x10e8b5 : 0x2ce66b,
        roughness: 0.35,
      });
      const grassStudMat = new THREE.MeshStandardMaterial({
        color: isCitadel ? 0x3bf7cc : 0x4bf585,
        roughness: 0.3,
      });
      const baseMidMat = new THREE.MeshStandardMaterial({
        color: isCitadel ? 0x8b5cf6 : 0x38bdf8,
        roughness: 0.38,
      });
      const baseBottomMat = new THREE.MeshStandardMaterial({
        color: isCitadel ? 0x6d28d9 : 0x0284c7,
        roughness: 0.42,
      });
      const whitePlasticMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.25,
      });
      const bluePadMat = new THREE.MeshStandardMaterial({
        color: 0x00a2ff,
        emissive: 0x0077cc,
        emissiveIntensity: 0.45,
        roughness: 0.22,
      });
      const cyanGlowMat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
      });
      const greenPadMat = new THREE.MeshStandardMaterial({
        color: 0x00d17f,
        emissive: 0x00995c,
        emissiveIntensity: 0.35,
        roughness: 0.24,
      });
      const lockedPadMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        roughness: 0.35,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xffd600,
        emissive: 0xff9f1c,
        emissiveIntensity: 0.35,
        metalness: 0.45,
        roughness: 0.2,
      });
      const orangeLockMat = new THREE.MeshStandardMaterial({
        color: 0xff9f1c,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.25,
        roughness: 0.25,
      });
      const redToyMat = new THREE.MeshStandardMaterial({
        color: 0xff3b6b,
        roughness: 0.28,
      });
      const trunkMat = new THREE.MeshStandardMaterial({
        color: 0xf4a261,
        roughness: 0.55,
      });
      const leafMat1 = new THREE.MeshStandardMaterial({
        color: 0x16d96a,
        roughness: 0.38,
      });
      const leafMat2 = new THREE.MeshStandardMaterial({
        color: 0x52f28a,
        roughness: 0.35,
      });
      const darkVisorMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.18,
      });

      const studGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12);

      const displayStops: WorldDioramaStop[] =
        stops.length > 0
          ? stops
          : [
              {
                id: "placeholder",
                position: 1,
                title: tMap("emptyTitle"),
                xpReward: 50,
                status: "available",
              },
            ];

      // Sweeping Roblox Obby Island Layout
      const islandCoords: THREE.Vector3[] = displayStops.map((_, idx) => {
        if (displayStops.length === 1) return new THREE.Vector3(0, 0, 0);
        const t = idx / Math.max(1, displayStops.length - 1);
        const x = -4.2 + idx * 4.7;
        const z = 1.6 - idx * 1.5 + Math.sin(idx * 1.4) * 1.85;
        const y = -0.2 + t * 1.55 + (idx % 2 === 0 ? 0.1 : -0.2);
        return new THREE.Vector3(x, y, z);
      });

      const centerShift = new THREE.Vector3();
      islandCoords.forEach((v) => centerShift.add(v));
      centerShift.divideScalar(islandCoords.length);
      islandCoords.forEach((v) => {
        v.x -= centerShift.x;
        v.z -= centerShift.z;
      });

      const islandPositions = new Map<string, THREE.Vector3>();
      const clickableMeshes: THREE.Object3D[] = [];
      const obbySteps: { mesh: THREE.Object3D; baseY: number; phase: number }[] = [];
      const spinningStars: THREE.Object3D[] = [];
      const pulsingRings: THREE.Object3D[] = [];
      const spinningBlades: THREE.Object3D[] = [];
      const floatingIslands: {
        group: THREE.Group;
        baseY: number;
        phase: number;
        stop?: WorldDioramaStop;
      }[] = [];
      const petCubes: { group: THREE.Group; center: THREE.Vector3; radius: number; phase: number }[] = [];
      const clouds: { group: THREE.Group; baseX: number; speed: number; phase: number }[] = [];

      const biboHolder = new THREE.Group();
      const biboPadOffsetY = 0.58;
      let blockyBiboRef: THREE.Group | null = createBlockyBibo();

      // Helper: build tiny blocky flowers + grass details for an island
      const flowerPetals = [0xff4d6d, 0xffd600, 0x00a2ff] as const;
      const addIslandDetails = (island: THREE.Group, size: number, seed: number) => {
        const half = size * 0.34;
        for (let f = 0; f < 3; f += 1) {
          const ang = seed * 1.9 + f * 2.1;
          const fx = Math.cos(ang) * half;
          const fz = Math.sin(ang) * half;
          const stem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), leafMat1);
          stem.position.set(fx, 0.38, fz);
          island.add(stem);
          const bloom = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 0.12, 0.16),
            new THREE.MeshStandardMaterial({
              color: flowerPetals[(seed + f) % flowerPetals.length],
              roughness: 0.3,
            }),
          );
          bloom.position.set(fx, 0.52, fz);
          island.add(bloom);
        }
      };

      // Helper: build a crisp studded Roblox blocky toy island!
      const buildRobloxIsland = (size: number) => {
        const island = new THREE.Group();

        // Top bright emerald studded baseplate
        const topPlate = new THREE.Mesh(
          new THREE.BoxGeometry(size, 0.36, size),
          grassTopMat,
        );
        topPlate.position.y = 0.1;
        island.add(topPlate);

        // Raised Roblox plastic studs along the border of the baseplate!
        const half = size * 0.42;
        const studSteps = 4;
        for (let sx = 0; sx <= studSteps; sx += 1) {
          for (let sz = 0; sz <= studSteps; sz += 1) {
            if (sx > 0 && sx < studSteps && sz > 0 && sz < studSteps) continue;
            const stud = new THREE.Mesh(studGeo, grassStudMat);
            stud.position.set(
              -half + (sx / studSteps) * half * 2,
              0.31,
              -half + (sz / studSteps) * half * 2,
            );
            island.add(stud);
          }
        }

        // Stepped crisp bright toy-blue / purple blocky layers underneath
        const midBlock = new THREE.Mesh(
          new THREE.BoxGeometry(size * 0.84, 0.62, size * 0.84),
          baseMidMat,
        );
        midBlock.position.y = -0.38;
        island.add(midBlock);

        const bottomBlock = new THREE.Mesh(
          new THREE.BoxGeometry(size * 0.56, 0.58, size * 0.56),
          baseBottomMat,
        );
        bottomBlock.position.y = -0.96;
        island.add(bottomBlock);

        return island;
      };

      // ---------------------------------------------------------------------
      // BUILD ROBLOX STAGE ISLANDS
      // ---------------------------------------------------------------------
      const activeIdx = Math.max(
        0,
        displayStops.findIndex((s) => s.status === "available"),
      );

      for (let idx = 0; idx < displayStops.length; idx += 1) {
        const stop = displayStops[idx];
        const pos = islandCoords[idx];
        islandPositions.set(stop.id, pos.clone());

        const isActive = stop.status === "available";
        const isCompleted = stop.status === "completed";
        const islandSize = isActive ? 3.8 : 3.2;

        const island = buildRobloxIsland(islandSize);
        island.position.copy(pos);

        // Generous invisible click target
        const hitMesh = new THREE.Mesh(
          new THREE.BoxGeometry(islandSize * 1.02, 2.5, islandSize * 1.02),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        hitMesh.position.y = 0.9;
        hitMesh.userData = { stop };
        island.add(hitMesh);
        clickableMeshes.push(hitMesh);

        // Blocky Roblox trees on back corners
        const t1 = createRobloxTree(trunkMat, leafMat1, leafMat2, 0.82);
        t1.position.set(-islandSize * 0.36, 0.28, -islandSize * 0.34);
        island.add(t1);

        const t2 = createRobloxTree(trunkMat, leafMat2, leafMat1, 0.65);
        t2.position.set(islandSize * 0.36, 0.28, -islandSize * 0.36);
        island.add(t2);

        if (isActive) {
          // Classic Roblox SpawnLocation Glowing Pad!
          const outerPad = new THREE.Mesh(
            new THREE.BoxGeometry(2.15, 0.22, 2.15),
            whitePlasticMat,
          );
          outerPad.position.y = 0.38;
          outerPad.userData = { stop };
          island.add(outerPad);
          clickableMeshes.push(outerPad);

          const innerPad = new THREE.Mesh(
            new THREE.BoxGeometry(1.75, 0.08, 1.75),
            bluePadMat,
          );
          innerPad.position.y = 0.52;
          island.add(innerPad);

          // Glowing holographic concentric SpawnPad rings + double golden aura halo!
          const holoMat = new THREE.MeshBasicMaterial({
            color: 0x67f2ff,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
          });
          const innerHolo = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.56, 32), holoMat);
          innerHolo.rotation.x = -Math.PI / 2;
          innerHolo.position.y = 0.57;
          island.add(innerHolo);

          const outerHolo = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.8, 32), holoMat);
          outerHolo.rotation.x = -Math.PI / 2;
          outerHolo.position.y = 0.57;
          island.add(outerHolo);

          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(1.28, 0.055, 10, 40),
            goldMat,
          );
          ring.rotation.x = Math.PI / 2;
          ring.position.y = 0.62;
          island.add(ring);
          pulsingRings.push(ring);

          const outerGlowRing = new THREE.Mesh(
            new THREE.TorusGeometry(1.38, 0.12, 10, 40),
            new THREE.MeshBasicMaterial({
              color: 0xffe066,
              transparent: true,
              opacity: 0.28,
            }),
          );
          outerGlowRing.rotation.x = Math.PI / 2;
          outerGlowRing.position.y = 0.62;
          island.add(outerGlowRing);
          pulsingRings.push(outerGlowRing);

          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.62, 1.15, 2.2, 20, 1, true),
            new THREE.MeshBasicMaterial({
              color: 0x38e8ff,
              transparent: true,
              opacity: 0.16,
              side: THREE.DoubleSide,
            }),
          );
          beam.position.y = 1.66;
          beam.userData = { noShadow: true };
          island.add(beam);
        } else if (isCompleted) {
          // Bright Roblox Emerald Completed Pad + 3 Glossy Gold Stars
          const pad = new THREE.Mesh(
            new THREE.BoxGeometry(1.9, 0.24, 1.9),
            greenPadMat,
          );
          pad.position.y = 0.38;
          pad.userData = { stop };
          island.add(pad);
          clickableMeshes.push(pad);

          const rim = new THREE.Mesh(
            new THREE.BoxGeometry(2.08, 0.1, 2.08),
            goldMat,
          );
          rim.position.y = 0.31;
          island.add(rim);

          const starGroup = new THREE.Group();
          starGroup.position.y = 1.28;
          for (let s = -1; s <= 1; s += 1) {
            const star = new THREE.Mesh(
              new THREE.OctahedronGeometry(s === 0 ? 0.34 : 0.23, 0),
              goldMat,
            );
            star.position.set(s * 0.48, s === 0 ? 0.18 : 0, 0);
            starGroup.add(star);
          }
          island.add(starGroup);
          spinningStars.push(starGroup);
        } else {
          // Clean Bright Frost-White Locked Pad + Glossy Tangerine-Gold Padlock
          const pad = new THREE.Mesh(
            new THREE.BoxGeometry(1.8, 0.22, 1.8),
            lockedPadMat,
          );
          pad.position.y = 0.38;
          pad.userData = { stop };
          island.add(pad);
          clickableMeshes.push(pad);

          const lockBody = new THREE.Mesh(
            new THREE.BoxGeometry(0.64, 0.54, 0.28),
            orangeLockMat,
          );
          lockBody.position.set(0, 0.88, 0);
          island.add(lockBody);

          const lockArch = new THREE.Mesh(
            new THREE.TorusGeometry(0.22, 0.065, 8, 16, Math.PI),
            goldMat,
          );
          lockArch.position.set(0, 1.14, 0);
          island.add(lockArch);

          const keyhole = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, 0.18, 0.31),
            darkVisorMat,
          );
          keyhole.position.set(0, 0.86, 0);
          island.add(keyhole);
        }

        addIslandDetails(island, islandSize, idx);
        world.add(island);
        floatingIslands.push({ group: island, baseY: pos.y, phase: idx * 1.15, stop });
      }

      // ---------------------------------------------------------------------
      // GLOWING RAINBOW ROBLOX OBBY STEPPING-STONE BRIDGES + TRANSLUCENT RAILS!
      // ---------------------------------------------------------------------
      const railGlowMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.62,
      });
      for (let i = 0; i < islandCoords.length - 1; i += 1) {
        const p1 = islandCoords[i];
        const p2 = islandCoords[i + 1];
        const dir = p2.clone().sub(p1).normalize();
        const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
        const startPt = p1.clone().addScaledVector(dir, 1.9);
        const endPt = p2.clone().addScaledVector(dir, -1.8);
        const midPt = startPt.clone().lerp(endPt, 0.5);
        midPt.y += 0.45;

        const curve = new THREE.CatmullRomCurve3([startPt, midPt, endPt]);
        const stepCount = 5;
        for (let k = 1; k <= stepCount; k += 1) {
          const u = k / (stepCount + 1);
          const pt = curve.getPoint(u);
          const colorHex = OBBY_RAINBOW[(i * 2 + k) % OBBY_RAINBOW.length];
          const stepMat = new THREE.MeshStandardMaterial({
            color: colorHex,
            emissive: colorHex,
            emissiveIntensity: 0.22,
            roughness: 0.22,
          });
          const block = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.2, 0.72), stepMat);
          block.position.copy(pt);
          world.add(block);
          obbySteps.push({ mesh: block, baseY: pt.y, phase: i * 1.4 + k * 0.65 });
        }

        // Translucent glowing energy rails hovering along both sides of the rainbow bridge
        for (const side of [-1, 1]) {
          const railPts = [0, 0.5, 1].map((u) => {
            const pt = curve.getPoint(u).addScaledVector(perp, side * 0.44);
            pt.y += 0.42;
            return pt;
          });
          const railCurve = new THREE.CatmullRomCurve3(railPts);
          const railMesh = new THREE.Mesh(
            new THREE.TubeGeometry(railCurve, 18, 0.045, 6, false),
            railGlowMat,
          );
          railMesh.userData = { noShadow: true };
          world.add(railMesh);
        }
      }

      // ---------------------------------------------------------------------
      // FUN ROBLOX SCENIC ISLETS: COLORFUL TOY ROCKET + SPINNING PINWHEEL WINDMILL
      // ---------------------------------------------------------------------
      const firstPos = islandCoords[0] ?? new THREE.Vector3(0, 0, 0);
      const rocketIslet = buildRobloxIsland(2.4);
      rocketIslet.position.set(firstPos.x - 3.6, firstPos.y + 0.9, firstPos.z - 2.3);

      // Toy Rocket Ship!
      const rocketBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.44, 1.45, 12),
        whitePlasticMat,
      );
      rocketBody.position.y = 1.15;
      rocketIslet.add(rocketBody);

      const rocketNose = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.65, 12), redToyMat);
      rocketNose.position.y = 2.2;
      rocketIslet.add(rocketNose);

      const rocketWindow = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), cyanGlowMat);
      rocketWindow.rotation.x = Math.PI / 2;
      rocketWindow.position.set(0, 1.35, 0.38);
      rocketIslet.add(rocketWindow);

      for (let f = 0; f < 3; f += 1) {
        const ang = (f / 3) * Math.PI * 2;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.36), redToyMat);
        fin.position.set(Math.sin(ang) * 0.45, 0.65, Math.cos(ang) * 0.45);
        fin.rotation.y = ang;
        rocketIslet.add(fin);
      }
      addIslandDetails(rocketIslet, 2.4, 7);
      world.add(rocketIslet);
      floatingIslands.push({ group: rocketIslet, baseY: rocketIslet.position.y, phase: 2.2 });

      // Right Scenic Islet: Rainbow Pinwheel Windmill!
      const lastPos = islandCoords[islandCoords.length - 1] ?? new THREE.Vector3(3, 1, -2);
      const pinwheelIslet = buildRobloxIsland(2.4);
      pinwheelIslet.position.set(lastPos.x + 3.4, lastPos.y + 0.65, lastPos.z - 1.5);

      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.85, 0.62), whitePlasticMat);
      tower.position.y = 1.18;
      pinwheelIslet.add(tower);

      const rotor = new THREE.Group();
      rotor.position.set(0, 2.0, 0.36);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 12), goldMat);
      hub.rotation.x = Math.PI / 2;
      rotor.add(hub);
      for (let b = 0; b < 4; b += 1) {
        const bladeMat = new THREE.MeshStandardMaterial({
          color: OBBY_RAINBOW[b % OBBY_RAINBOW.length],
          roughness: 0.25,
        });
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.92, 0.05), bladeMat);
        const pivot = new THREE.Group();
        blade.position.y = 0.48;
        pivot.add(blade);
        pivot.rotation.z = (b * Math.PI) / 2;
        rotor.add(pivot);
      }
      pinwheelIslet.add(rotor);
      spinningBlades.push(rotor);
      addIslandDetails(pinwheelIslet, 2.4, 11);
      world.add(pinwheelIslet);
      floatingIslands.push({ group: pinwheelIslet, baseY: pinwheelIslet.position.y, phase: 3.9 });

      // Ambient floating golden sparkles around the archipelago
      const sparkleGeo = new THREE.BufferGeometry();
      const sparkleCoords = new Float32Array(42 * 3);
      for (let sp = 0; sp < 42; sp += 1) {
        const anchor = islandCoords[sp % islandCoords.length] ?? new THREE.Vector3();
        const ang = sp * 1.7;
        const rad = 1.1 + (sp % 4) * 0.6;
        sparkleCoords[sp * 3] = anchor.x + Math.cos(ang) * rad;
        sparkleCoords[sp * 3 + 1] = anchor.y + 0.8 + (sp % 5) * 0.45;
        sparkleCoords[sp * 3 + 2] = anchor.z + Math.sin(ang) * rad;
      }
      sparkleGeo.setAttribute("position", new THREE.BufferAttribute(sparkleCoords, 3));
      const sparklePoints = new THREE.Points(
        sparkleGeo,
        new THREE.PointsMaterial({ color: 0xffe875, size: 0.13, transparent: true, opacity: 0.85 }),
      );
      world.add(sparklePoints);

      // Enable real soft shadows across all solid 3D world geometry!
      world.traverse((obj) => {
        if (obj instanceof THREE.Mesh && !obj.userData?.noShadow) {
          const mat = obj.material as THREE.Material;
          if (mat && mat.visible !== false && !(mat instanceof THREE.MeshBasicMaterial)) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        }
      });

      // ---------------------------------------------------------------------
      // CUTE FLOATING ROBLOX CUBE PETS BOUNCING AROUND THE ISLANDS!
      // ---------------------------------------------------------------------
      const petColors = [0x00a2ff, 0xff4d6d] as const;
      for (let p = 0; p < 2; p += 1) {
        const pet = new THREE.Group();
        const petMat = new THREE.MeshStandardMaterial({ color: petColors[p], roughness: 0.25 });
        const cube = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), petMat);
        pet.add(cube);
        const face = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.04), whitePlasticMat);
        face.position.set(0, 0.02, 0.21);
        pet.add(face);
        const eye1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.05), darkVisorMat);
        eye1.position.set(-0.08, 0.04, 0.22);
        pet.add(eye1);
        const eye2 = eye1.clone();
        eye2.position.x = 0.08;
        pet.add(eye2);

        const center = islandCoords[p % islandCoords.length].clone();
        center.y += 2.0 + p * 0.45;
        pet.position.copy(center);
        world.add(pet);
        petCubes.push({ group: pet, center, radius: 1.95 + p * 0.4, phase: p * 3.1 });
      }

      // ---------------------------------------------------------------------
      // SOFT LAYERED MULTI-PUFF LOW-POLY CLOUDS IN THE BRIGHT SKY
      // ---------------------------------------------------------------------
      const cloudPuffGeo = new THREE.IcosahedronGeometry(1, 1);
      const cloudTopMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.74,
        metalness: 0.0,
      });
      const cloudUnderMat = new THREE.MeshStandardMaterial({
        color: 0xdff2ff,
        roughness: 0.84,
        metalness: 0.0,
      });
      const cloudSpots = [
        [-9.8, 3.8, -7.2, 1.25],
        [9.9, 4.3, -8.2, 1.4],
        [-10.2, -1.9, -3.4, 1.5],
        [10.4, -1.5, -2.5, 1.42],
        [0.2, -3.1, -6.8, 1.75],
        [-4.8, 4.8, -10.8, 1.3],
        [5.1, 5.1, -11.2, 1.26],
      ] as const;
      const puffLayout = [
        { pos: [0, -0.14, 0], scale: [1.55, 0.42, 0.92], under: true },
        { pos: [-0.82, 0.04, 0.08], scale: [0.76, 0.56, 0.68], under: false },
        { pos: [0.05, 0.28, 0.02], scale: [0.95, 0.72, 0.78], under: false },
        { pos: [0.86, 0.02, -0.06], scale: [0.72, 0.52, 0.65], under: false },
        { pos: [-0.28, 0.16, -0.35], scale: [0.68, 0.5, 0.58], under: true },
      ] as const;
      for (let c = 0; c < cloudSpots.length; c += 1) {
        const [cx, cy, cz, cs] = cloudSpots[c];
        const cg = new THREE.Group();
        for (const puff of puffLayout) {
          const mesh = new THREE.Mesh(
            cloudPuffGeo,
            puff.under ? cloudUnderMat : cloudTopMat,
          );
          mesh.position.set(puff.pos[0], puff.pos[1], puff.pos[2]);
          mesh.scale.set(puff.scale[0], puff.scale[1], puff.scale[2]);
          mesh.userData = { noShadow: true };
          cg.add(mesh);
        }
        cg.position.set(cx, cy, cz);
        cg.rotation.y = (c % 4) * 0.45 - 0.5;
        cg.scale.setScalar(cs);
        scene.add(cg);
        clouds.push({ group: cg, baseX: cx, speed: 0.14 + (c % 3) * 0.045, phase: c * 1.2 });
      }

      // ---------------------------------------------------------------------
      // BIBO MASCOT HOLDER (STEPPING-STONE ISLAND HOPPING + CELEBRATION BURST)
      // ---------------------------------------------------------------------
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let loadedBiboModel: THREE.Object3D | null = null;
      const biboVisualGroup = new THREE.Group();
      if (blockyBiboRef) {
        biboVisualGroup.add(blockyBiboRef);
      }
      biboHolder.add(biboVisualGroup);

      // Gentle highlight ring shown when Bibo arrives cleanly under reduced-motion
      const biboHighlightRing = new THREE.Mesh(
        new THREE.RingGeometry(0.68, 0.92, 28),
        new THREE.MeshBasicMaterial({
          color: 0xffd43b,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        }),
      );
      biboHighlightRing.rotation.x = -Math.PI / 2;
      biboHighlightRing.position.y = 0.05;
      biboHighlightRing.visible = false;
      biboHighlightRing.userData = { noShadow: true };
      biboHolder.add(biboHighlightRing);
      world.add(biboHolder);

      // Celebratory 3D particle burst pool when Bibo lands on a newly unlocked island
      const burstCount = 28;
      const burstPositions = new Float32Array(burstCount * 3);
      const burstColors = new Float32Array(burstCount * 3);
      const burstVelocities: THREE.Vector3[] = [];
      const burstPalette = [
        new THREE.Color(0xffd43b),
        new THREE.Color(0x00d27a),
        new THREE.Color(0x38bdf8),
        new THREE.Color(0xff6b9d),
      ];
      for (let i = 0; i < burstCount; i += 1) {
        const col = burstPalette[i % burstPalette.length];
        burstColors[i * 3] = col.r;
        burstColors[i * 3 + 1] = col.g;
        burstColors[i * 3 + 2] = col.b;
        burstVelocities.push(new THREE.Vector3());
      }
      const burstGeo = new THREE.BufferGeometry();
      burstGeo.setAttribute("position", new THREE.BufferAttribute(burstPositions, 3));
      burstGeo.setAttribute("color", new THREE.BufferAttribute(burstColors, 3));
      const burstMat = new THREE.PointsMaterial({
        size: 0.24,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const burstPoints = new THREE.Points(burstGeo, burstMat);
      burstPoints.visible = false;
      world.add(burstPoints);

      let burstAge = -1;
      const burstDuration = 0.9;
      const triggerCelebrationBurst = (origin: THREE.Vector3) => {
        if (reducedMotion) return;
        burstAge = 0;
        burstPoints.visible = true;
        burstMat.opacity = 1;
        const posAttr = burstGeo.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < burstCount; i += 1) {
          const angle = (i / burstCount) * Math.PI * 2 + (i % 3) * 0.22;
          const speed = 1.6 + (i % 5) * 0.48;
          burstVelocities[i].set(
            Math.cos(angle) * speed,
            2.6 + (i % 4) * 0.65,
            Math.sin(angle) * speed,
          );
          posAttr.setXYZ(i, origin.x, origin.y + 0.55, origin.z);
        }
        posAttr.needsUpdate = true;
      };

      const stopById = new Map<string, WorldDioramaStop>();
      for (const s of displayStops) stopById.set(s.id, s);

      const getBiboSpotForStop = (stopId: string): THREE.Vector3 | null => {
        const islandEntry = floatingIslands.find((f) => f.stop?.id === stopId);
        if (islandEntry) {
          return new THREE.Vector3(
            islandEntry.group.position.x,
            islandEntry.group.position.y + biboPadOffsetY,
            islandEntry.group.position.z,
          );
        }
        const p = islandPositions.get(stopId);
        return p ? new THREE.Vector3(p.x, p.y + biboPadOffsetY, p.z) : null;
      };

      interface BiboHopState {
        curve: THREE.QuadraticBezierCurve3;
        startTime: number;
        duration: number;
        targetStopId: string;
        celebrateOnLand: boolean;
        facingYaw: number;
      }
      let biboHopAnim: BiboHopState | null = null;
      let currentBiboStopId = displayStops[activeIdx]?.id ?? displayStops[0]?.id ?? "placeholder";

      const setBiboAtStopImmediate = (stopId: string, showHighlight = false) => {
        const spot = getBiboSpotForStop(stopId);
        if (!spot) return;
        biboHolder.position.copy(spot);
        biboHolder.rotation.y = 0;
        biboVisualGroup.scale.set(1, 1, 1);
        biboHighlightRing.visible = showHighlight;
        currentBiboStopId = stopId;
        biboHopAnim = null;
      };

      // Camera framing & interaction
      cameraStateRef.current.islandPositions = islandPositions;
      cameraStateRef.current.targetDistance = Math.max(12.2, displayStops.length * 2.1 + 7.2);
      const initialStop = displayStops[activeIdx] ?? displayStops[0];
      const initialPos = islandPositions.get(initialStop.id);
      if (initialPos) {
        cameraStateRef.current.targetLookAt.set(
          initialPos.x * 0.4,
          initialPos.y + 0.5,
          initialPos.z * 0.4,
        );
      }

      let yaw = cameraStateRef.current.targetYaw;
      let pitch = cameraStateRef.current.targetPitch;
      let distance = cameraStateRef.current.targetDistance;
      const lookAt = cameraStateRef.current.targetLookAt.clone();

      let isDragging = false;
      let draggedDistance = 0;
      let lastX = 0;
      let lastY = 0;
      let hoveredId: string | null = null;
      const activePointers = new Map<number, { x: number; y: number }>();
      let prevPinchDistance: number | null = null;

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const projVec = new THREE.Vector3();

      const updateCalloutPosition = () => {
        const el = calloutRef.current;
        if (!el) return;
        const activeSelId = selectedIdRef.current ?? displayStops[activeIdx]?.id;
        const islandEntry = floatingIslands.find((f) => f.stop?.id === activeSelId);
        if (!islandEntry) {
          el.style.opacity = "0";
          return;
        }
        projVec.copy(islandEntry.group.position);
        projVec.y += islandEntry.stop?.status === "available" ? 2.45 : 1.9;
        projVec.project(camera);

        const w = container.clientWidth;
        const h = container.clientHeight;
        if (projVec.z > 1) {
          el.style.opacity = "0";
          return;
        }
        const rawX = (projVec.x * 0.5 + 0.5) * w + 18;
        const rawY = (-projVec.y * 0.5 + 0.5) * h - 14;
        const clampedX = Math.max(155, Math.min(w - 155, rawX));
        const clampedY = Math.max(210, Math.min(h - 190, rawY));
        el.style.opacity = "1";
        el.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0) translate(-50%, -100%)`;
      };

      const updateCameraMatrices = (lerpFactor: number) => {
        const cs = cameraStateRef.current;
        yaw += (cs.targetYaw - yaw) * lerpFactor;
        pitch += (cs.targetPitch - pitch) * lerpFactor;
        distance += (cs.targetDistance - distance) * lerpFactor;
        lookAt.lerp(cs.targetLookAt, lerpFactor);

        camera.position.x = lookAt.x + Math.sin(yaw) * Math.cos(pitch) * distance;
        camera.position.y = lookAt.y + Math.sin(pitch) * distance;
        camera.position.z = lookAt.z + Math.cos(yaw) * Math.cos(pitch) * distance;
        camera.lookAt(lookAt);
      };

      const renderOnce = () => {
        if (disposed) return;
        updateCameraMatrices(1);
        renderer.render(scene, camera);
        updateCalloutPosition();
      };

      const moveBiboToStop = (stopId: string, celebrate = false) => {
        const targetStop = stopById.get(stopId);
        if (!targetStop || targetStop.status === "locked") return;
        const endSpot = getBiboSpotForStop(stopId);
        if (!endSpot) return;

        if (reducedMotion) {
          setBiboAtStopImmediate(stopId, true);
          renderOnce();
          return;
        }

        if (stopId === currentBiboStopId && !biboHopAnim) {
          if (celebrate) triggerCelebrationBurst(endSpot);
          return;
        }

        const startSpot = biboHolder.position.clone();
        const midSpot = startSpot.clone().lerp(endSpot, 0.5);
        const hopHeight = Math.max(1.85, startSpot.distanceTo(endSpot) * 0.42);
        midSpot.y = Math.max(startSpot.y, endSpot.y) + hopHeight;

        const facingYaw = Math.atan2(endSpot.x - startSpot.x, endSpot.z - startSpot.z);
        biboHighlightRing.visible = false;
        biboHopAnim = {
          curve: new THREE.QuadraticBezierCurve3(startSpot, midSpot, endSpot),
          startTime: performance.now(),
          duration: 720,
          targetStopId: stopId,
          celebrateOnLand: celebrate || stopId !== currentBiboStopId,
          facingYaw,
        };
        currentBiboStopId = stopId;
      };

      cameraStateRef.current.requestRender = renderOnce;
      cameraStateRef.current.moveBiboToStop = moveBiboToStop;

      // Detect newly unlocked chapter via localStorage so Bibo hops across stepping stones on arrival
      const latestUnlockedStop =
        displayStops.find((s) => s.status === "available") ??
        [...displayStops].reverse().find((s) => s.status === "completed") ??
        displayStops[activeIdx] ??
        displayStops[0];

      const unlockStorageKey = `crj:last-unlocked-stop:${themeKey}`;
      let prevUnlockedStopId: string | null = null;
      try {
        prevUnlockedStopId = window.localStorage.getItem(unlockStorageKey);
        if (latestUnlockedStop && latestUnlockedStop.id !== "placeholder") {
          window.localStorage.setItem(unlockStorageKey, latestUnlockedStop.id);
        }
      } catch {
        // Ignore storage errors in restricted environments
      }

      if (
        prevUnlockedStopId &&
        latestUnlockedStop &&
        prevUnlockedStopId !== latestUnlockedStop.id &&
        stopById.has(prevUnlockedStopId)
      ) {
        setBiboAtStopImmediate(prevUnlockedStopId, false);
        if (reducedMotion) {
          setBiboAtStopImmediate(latestUnlockedStop.id, true);
        } else {
          window.setTimeout(() => {
            if (!disposed) {
              moveBiboToStop(latestUnlockedStop.id, true);
            }
          }, 260);
        }
      } else {
        setBiboAtStopImmediate(currentBiboStopId, false);
      }

      // Load Sculta 3D Bibo inside biboVisualGroup so it hops smoothly with biboHolder
      const loader = new GLTFLoader();
      loader.load(
        "/models/bibo-robot.glb",
        (gltf) => {
          if (disposed) {
            disposeSceneTree(gltf.scene);
            return;
          }
          if (blockyBiboRef) {
            biboVisualGroup.remove(blockyBiboRef);
            disposeSceneTree(blockyBiboRef);
            blockyBiboRef = null;
          }
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const scale = 1.68 / maxDim;
          model.scale.setScalar(scale);
          const minScaledY = box.min.y * scale;
          const center = box.getCenter(new THREE.Vector3()).multiplyScalar(scale);
          model.position.set(-center.x, -minScaledY, -center.z);
          model.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          biboVisualGroup.add(model);
          loadedBiboModel = model;
          if (reducedMotion) renderOnce();
        },
        undefined,
        () => {
          // Keep blocky Bibo fallback
        },
      );

      const getPinchDistance = (): number | null => {
        if (activePointers.size !== 2) return null;
        const pts = Array.from(activePointers.values());
        return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      };

      const updatePointer = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (e: PointerEvent) => {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size === 2) {
          isDragging = false;
          draggedDistance = 999;
          prevPinchDistance = getPinchDistance();
          return;
        }
        if (activePointers.size === 1) {
          isDragging = true;
          draggedDistance = 0;
          lastX = e.clientX;
          lastY = e.clientY;
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (activePointers.has(e.pointerId)) {
          activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        // Two-finger pinch-to-zoom on touch screens
        if (activePointers.size === 2) {
          const pinchDist = getPinchDistance();
          if (pinchDist !== null && prevPinchDistance !== null) {
            const delta = pinchDist - prevPinchDistance;
            cameraStateRef.current.targetDistance = Math.max(
              8,
              Math.min(22, cameraStateRef.current.targetDistance - delta * 0.032),
            );
            if (reducedMotion) renderOnce();
          }
          prevPinchDistance = pinchDist;
          return;
        }

        updatePointer(e);
        if (isDragging && activePointers.size <= 1) {
          const dx = e.clientX - lastX;
          const dy = e.clientY - lastY;
          draggedDistance += Math.abs(dx) + Math.abs(dy);
          cameraStateRef.current.targetYaw -= dx * 0.0065;
          cameraStateRef.current.targetPitch = Math.max(
            0.22,
            Math.min(1.05, cameraStateRef.current.targetPitch + dy * 0.0055),
          );
          lastX = e.clientX;
          lastY = e.clientY;
          if (reducedMotion) renderOnce();
          return;
        }

        if (!reducedMotion) {
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(clickableMeshes, false);
          const hitStop = hits[0]?.object?.userData?.stop as WorldDioramaStop | undefined;
          hoveredId = hitStop?.id ?? null;
          renderer.domElement.style.cursor = hitStop ? "pointer" : "grab";
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        const hadMultiple = activePointers.size > 1;
        activePointers.delete(e.pointerId);
        prevPinchDistance = null;

        if (activePointers.size === 1) {
          const remaining = Array.from(activePointers.values())[0];
          lastX = remaining.x;
          lastY = remaining.y;
          isDragging = true;
          draggedDistance = 999;
          return;
        }

        const wasClick = !hadMultiple && draggedDistance < 8;
        isDragging = false;
        if (!wasClick) return;

        updatePointer(e);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        const hitStop = hits[0]?.object?.userData?.stop as WorldDioramaStop | undefined;
        if (hitStop && hitStop.id !== "placeholder") {
          const alreadySelected = selectedIdRef.current === hitStop.id;
          onSelectRef.current(hitStop);
          if (hitStop.status === "locked") {
            playRef.current("wrong");
          } else {
            moveBiboToStop(hitStop.id, false);
            if (alreadySelected) {
              playRef.current("unlock");
              onLaunchRef.current(hitStop);
            } else {
              playRef.current("pop");
            }
          }
          if (reducedMotion) renderOnce();
        }
      };

      const onPointerCancel = (e: PointerEvent) => {
        activePointers.delete(e.pointerId);
        prevPinchDistance = null;
        if (activePointers.size === 0) {
          isDragging = false;
        }
      };

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        cameraStateRef.current.targetDistance = Math.max(
          8,
          Math.min(22, cameraStateRef.current.targetDistance + e.deltaY * 0.008),
        );
        if (reducedMotion) renderOnce();
      };

      let isVisible = true;
      let rafId = 0;
      const startTime = performance.now();
      let lastFrameTime = startTime;

      const animate = (now: number) => {
        if (disposed || !isVisible || document.hidden || reducedMotion) {
          rafId = 0;
          return;
        }
        rafId = requestAnimationFrame(animate);
        const t = (now - startTime) * 0.001;
        const dt = Math.min((now - lastFrameTime) * 0.001, 0.05);
        lastFrameTime = now;

        updateCameraMatrices(0.09);

        for (const item of floatingIslands) {
          const hoverLift = item.stop && hoveredId === item.stop.id ? 0.28 : 0;
          const bob = Math.sin(t * 1.6 + item.phase) * 0.1;
          item.group.position.y += (item.baseY + bob + hoverLift - item.group.position.y) * 0.12;
        }
        for (const step of obbySteps) {
          step.mesh.position.y = step.baseY + Math.sin(t * 2.8 + step.phase) * 0.12;
        }
        for (const st of spinningStars) {
          st.rotation.y = t * 1.5;
        }
        for (const ring of pulsingRings) {
          const s = 1 + Math.sin(t * 3.2) * 0.06;
          ring.scale.set(s, s, 1);
          ring.rotation.z = t * 0.8;
        }
        for (const b of spinningBlades) {
          b.rotation.z = -t * 1.6;
        }
        for (const pet of petCubes) {
          pet.group.position.x = pet.center.x + Math.cos(t * 0.8 + pet.phase) * pet.radius;
          pet.group.position.z = pet.center.z + Math.sin(t * 0.8 + pet.phase) * pet.radius * 0.65;
          pet.group.position.y = pet.center.y + Math.abs(Math.sin(t * 3.2 + pet.phase)) * 0.35;
          pet.group.rotation.y = -t * 0.8 - pet.phase;
        }
        for (const c of clouds) {
          c.group.position.x = c.baseX + Math.sin(t * c.speed + c.phase) * 1.3;
        }

        // Bibo stepping-stone arc hop or gentle idle bob on current island
        if (biboHopAnim) {
          const elapsed = now - biboHopAnim.startTime;
          const rawP = Math.min(1, elapsed / biboHopAnim.duration);
          const eased = 1 - Math.pow(1 - rawP, 3);
          biboHopAnim.curve.getPoint(eased, biboHolder.position);
          const arcStretch = Math.sin(rawP * Math.PI);
          biboVisualGroup.scale.set(
            1 - arcStretch * 0.08,
            1 + arcStretch * 0.16,
            1 - arcStretch * 0.08,
          );
          biboHolder.rotation.y = biboHopAnim.facingYaw * (1 - rawP);

          if (rawP >= 1) {
            const landedSpot = getBiboSpotForStop(biboHopAnim.targetStopId);
            if (landedSpot) {
              biboHolder.position.copy(landedSpot);
              if (biboHopAnim.celebrateOnLand) {
                triggerCelebrationBurst(landedSpot);
              }
            }
            biboVisualGroup.scale.set(1, 1, 1);
            biboHolder.rotation.y = 0;
            biboHopAnim = null;
          }
        } else {
          const idleSpot = getBiboSpotForStop(currentBiboStopId);
          if (idleSpot) {
            biboHolder.position.copy(idleSpot);
          }
          const bibo = loadedBiboModel ?? blockyBiboRef;
          if (bibo) {
            bibo.rotation.y = Math.sin(t * 1.2) * 0.35;
          }
        }

        // Update celebratory particle burst
        if (burstAge >= 0) {
          burstAge += dt;
          if (burstAge >= burstDuration) {
            burstAge = -1;
            burstPoints.visible = false;
            burstMat.opacity = 0;
          } else {
            const posAttr = burstGeo.getAttribute("position") as THREE.BufferAttribute;
            for (let i = 0; i < burstCount; i += 1) {
              const vel = burstVelocities[i];
              vel.y -= 6.5 * dt;
              posAttr.setXYZ(
                i,
                posAttr.getX(i) + vel.x * dt,
                posAttr.getY(i) + vel.y * dt,
                posAttr.getZ(i) + vel.z * dt,
              );
            }
            posAttr.needsUpdate = true;
            burstMat.opacity = Math.max(0, 1 - burstAge / burstDuration);
          }
        }

        renderer.render(scene, camera);
        updateCalloutPosition();
      };

      const startLoop = () => {
        if (disposed || reducedMotion || rafId || !isVisible || document.hidden) return;
        lastFrameTime = performance.now();
        rafId = requestAnimationFrame(animate);
      };

      const stopLoop = () => {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };

      const onVisibility = () => {
        if (document.hidden) stopLoop();
        else if (reducedMotion) renderOnce();
        else startLoop();
      };

      const io = new IntersectionObserver(
        (entries) => {
          isVisible = entries[0]?.isIntersecting ?? true;
          if (isVisible) {
            if (reducedMotion) renderOnce();
            else startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.05 },
      );
      io.observe(container);

      renderer.domElement.style.cursor = "grab";
      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      renderer.domElement.addEventListener("pointermove", onPointerMove);
      renderer.domElement.addEventListener("pointerup", onPointerUp);
      renderer.domElement.addEventListener("pointercancel", onPointerCancel);
      renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
      document.addEventListener("visibilitychange", onVisibility);

      renderOnce();
      if (!reducedMotion) {
        startLoop();
      }

      const onResize = () => {
        if (disposed || !container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (!w || !h) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderOnce();
      };
      window.addEventListener("resize", onResize);

      return () => {
        disposed = true;
        stopLoop();
        io.disconnect();
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("resize", onResize);
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        renderer.domElement.removeEventListener("pointermove", onPointerMove);
        renderer.domElement.removeEventListener("pointerup", onPointerUp);
        renderer.domElement.removeEventListener("pointercancel", onPointerCancel);
        renderer.domElement.removeEventListener("wheel", onWheel);
        disposeSceneTree(scene);
        renderer.dispose();
      };
    }, [stops, themeKey, tMap]);

    const selectedStop =
      stops.find((s) => s.id === selectedStopId) ??
      stops.find((s) => s.status === "available") ??
      stops[0] ??
      null;

    if (webglFailed) return null;

    return (
      <div className="relative h-full w-full overflow-hidden">
        <div
          ref={mountRef}
          role="img"
          className="h-full w-full touch-none select-none"
          aria-label={tMap("controls3dHint")}
        />

        {/* Premium Ribbon-Header 3D Island Floating Callout Widget (md+ only; mobile uses bottom dock to avoid HUD overlap & duplicate Play CTAs) */}
        {selectedStop ? (
          <div
            ref={calloutRef}
            style={{ opacity: 0, willChange: "transform" }}
            className="pointer-events-auto absolute top-0 left-0 z-20 hidden flex-col items-center transition-opacity duration-200 md:flex"
          >
            <div className="rbx-callout w-[264px] overflow-hidden rounded-3xl text-left text-[#0F274A] sm:w-[286px]">
              {/* High-Contrast Solid-Gradient Top Ribbon Header */}
              <div
                className={`flex items-center justify-between gap-2 px-4 py-2.5 text-[11px] font-black tracking-wide text-white uppercase ${
                  selectedStop.status === "completed"
                    ? "rbx-callout-header-completed"
                    : selectedStop.status === "available"
                      ? "rbx-callout-header-active"
                      : "rbx-callout-header-locked"
                }`}
              >
                <span>
                  {tMap("chapterNumber", { number: formatNumber(selectedStop.position, locale) })}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0F274A]/25 px-2.5 py-0.5 text-[10px] font-black text-white">
                  <Sparkles aria-hidden className="size-3 text-[#FFE552]" />+
                  {formatNumber(selectedStop.xpReward, locale)} XP
                </span>
              </div>

              {/* Clean White Card Body */}
              <div className="p-4">
                <h3 className="text-base font-black leading-snug text-[#0F274A]">
                  {selectedStop.title}
                </h3>

                {selectedStop.status === "locked" ? (
                  <p className="mt-1 text-xs font-semibold text-[#64748B]">
                    {tHub("lockedIslandTip")}
                  </p>
                ) : null}

                <div className="mt-3">
                  {selectedStop.status === "locked" ? (
                    <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-[#E2E8F0] bg-[#F1F5F9] px-4 py-2.5 text-xs font-black text-[#64748B]">
                      <Lock aria-hidden className="size-4 text-[#F59E0B]" />
                      {tMap("status.locked")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        play("unlock");
                        onLaunchMission(selectedStop);
                      }}
                      className="rbx-btn-play inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-black tracking-wide uppercase"
                    >
                      {selectedStop.status === "completed" ? (
                        <Check aria-hidden className="size-4 stroke-[3.5]" />
                      ) : (
                        <Play aria-hidden className="size-4 fill-current" />
                      )}
                      {tHub("playMission")}
                      <ArrowRight aria-hidden className="size-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Translucent Frosted-Glass SVG Pointer Triangle */}
            <svg
              aria-hidden
              viewBox="0 0 28 14"
              className="-mt-0.5 h-3.5 w-7 shrink-0 opacity-90 drop-shadow-sm"
            >
              <path
                d="M2 0 L14 12 L26 0 Z"
                fill="rgba(244, 251, 255, 0.92)"
                stroke="rgba(255, 255, 255, 0.95)"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ) : null}
      </div>
    );
  },
);
