"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { ArrowRight, Check, Lock, Play, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useGameSound } from "@/components/game/sound-provider";
import type { StoryMapStop } from "@/components/story-map/story-map-view";
import type { AppLocale } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";

interface LevelFlowchart3DProps {
  stops: StoryMapStop[];
}

function disposeObject3D(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => materials.add(m));
    } else if (mat) {
      materials.add(mat);
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

/**
 * Interactive Three.js WebGL 3D Game Level Flowchart!
 * - Bright Creative Juniors brand-colored 3D hexagonal island pedestals
 * - Curved 3D energy bridges connecting Level 1 → Level 2 → ...
 * - Spinning 3D gold stars above completed levels & Berry Pink / Purple beacon on active level
 * - Full GPU disposal, shared geometries, off-screen/tab pause, reduced-motion support, & SFX
 */
export function LevelFlowchart3D({ stops }: LevelFlowchart3DProps) {
  const router = useRouter();
  const routerRef = useRef(router);
  const { play } = useGameSound();
  const playRef = useRef(play);

  useEffect(() => {
    routerRef.current = router;
    playRef.current = play;
  }, [router, play]);

  const locale = useLocale() as AppLocale;
  const t = useTranslations("StoryMap");

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedStop, setSelectedStop] = useState<StoryMapStop | null>(
    () => stops.find((s) => s.status === "available") ?? stops[0] ?? null,
  );
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || stops.length === 0) return;
    if (container.clientWidth === 0 || container.clientHeight === 0) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 420;
    const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);

    // Bright daylight Creative Juniors lighting
    scene.add(new THREE.AmbientLight(0xfffdf8, 1.45));
    const dirLight = new THREE.DirectionalLight(0xffffff, 2.0);
    dirLight.position.set(8, 14, 10);
    scene.add(dirLight);

    const tealLight = new THREE.PointLight(0x009b85, 11, 30);
    tealLight.position.set(-6, 6, 4);
    scene.add(tealLight);

    const purpleLight = new THREE.PointLight(0x7c2a90, 11, 30);
    purpleLight.position.set(6, 5, -4);
    scene.add(purpleLight);

    const world = new THREE.Group();
    scene.add(world);

    // Winding 3D coordinates for each chapter stop
    const spacing = 3.2;
    const startX = -((stops.length - 1) * spacing) / 2;
    const nodeCoords = stops.map((_, idx) => {
      const x = startX + idx * spacing;
      const z = Math.sin(idx * 1.25) * 1.45;
      const y = idx * 0.25 - ((stops.length - 1) * 0.25) / 2;
      return new THREE.Vector3(x, y, z);
    });

    // Shared brand materials
    const completedMat = new THREE.MeshStandardMaterial({
      color: 0x009b85,
      emissive: 0x006c5c,
      emissiveIntensity: 0.35,
      metalness: 0.25,
      roughness: 0.28,
    });
    const availableMat = new THREE.MeshStandardMaterial({
      color: 0x7c2a90,
      emissive: 0x551964,
      emissiveIntensity: 0.55,
      metalness: 0.3,
      roughness: 0.22,
    });
    const lockedMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.25,
      roughness: 0.55,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbb03b,
      emissive: 0xf6921e,
      emissiveIntensity: 0.5,
      metalness: 0.55,
      roughness: 0.22,
    });
    const pinkGlowMat = new THREE.MeshStandardMaterial({
      color: 0xec1d5a,
      emissive: 0xec1d5a,
      emissiveIntensity: 1.1,
      roughness: 0.18,
    });
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xec1d5a,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
    });
    const litPipeMat = new THREE.MeshStandardMaterial({
      color: 0x10c4aa,
      emissive: 0x009b85,
      emissiveIntensity: 0.75,
      metalness: 0.3,
      roughness: 0.3,
    });
    const dimPipeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.2,
      roughness: 0.55,
    });

    // Shared geometries (minimizes GPU buffer allocations)
    const pedestalGeo = new THREE.CylinderGeometry(0.95, 0.78, 0.55, 6);
    const rimGeo = new THREE.TorusGeometry(0.92, 0.06, 10, 6);
    const starGeo = new THREE.OctahedronGeometry(0.36, 0);
    const beaconGeo = new THREE.CylinderGeometry(0.18, 0.55, 1.8, 16, 1, true);
    const crystalGeo = new THREE.IcosahedronGeometry(0.42, 0);
    const pulseRingGeo = new THREE.TorusGeometry(1.15, 0.05, 10, 28);
    const lockBodyGeo = new THREE.BoxGeometry(0.45, 0.38, 0.22);
    const lockArcGeo = new THREE.TorusGeometry(0.16, 0.05, 8, 16, Math.PI);

    // Curved 3D energy bridges connecting consecutive stops
    for (let i = 0; i < stops.length - 1; i += 1) {
      const p1 = nodeCoords[i];
      const p2 = nodeCoords[i + 1];
      const mid = p1.clone().lerp(p2, 0.5);
      mid.y += 0.32;
      const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
      const tubeGeo = new THREE.TubeGeometry(curve, 22, 0.12, 8, false);
      const isLit = stops[i].status === "completed";
      world.add(new THREE.Mesh(tubeGeo, isLit ? litPipeMat : dimPipeMat));
    }

    const clickableMeshes: THREE.Object3D[] = [];
    const spinningStars: THREE.Object3D[] = [];
    const pulsingRings: THREE.Object3D[] = [];
    const pedestalGroups: { group: THREE.Group; baseY: number; stop: StoryMapStop }[] = [];

    stops.forEach((stop, idx) => {
      const pos = nodeCoords[idx];
      const group = new THREE.Group();
      group.position.copy(pos);

      const mat =
        stop.status === "completed"
          ? completedMat
          : stop.status === "available"
            ? availableMat
            : lockedMat;

      const pedestal = new THREE.Mesh(pedestalGeo, mat);
      pedestal.userData = { stop };
      group.add(pedestal);
      clickableMeshes.push(pedestal);

      const rim = new THREE.Mesh(
        rimGeo,
        stop.status === "completed"
          ? goldMat
          : stop.status === "available"
            ? pinkGlowMat
            : lockedMat,
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.28;
      group.add(rim);

      if (stop.status === "completed") {
        const star = new THREE.Mesh(starGeo, goldMat);
        star.position.y = 0.95;
        star.userData = { stop };
        group.add(star);
        spinningStars.push(star);
        clickableMeshes.push(star);
      } else if (stop.status === "available") {
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.y = 1.15;
        group.add(beacon);

        const crystal = new THREE.Mesh(crystalGeo, pinkGlowMat);
        crystal.position.y = 1.05;
        crystal.userData = { stop };
        group.add(crystal);
        spinningStars.push(crystal);
        clickableMeshes.push(crystal);

        const pulseRing = new THREE.Mesh(pulseRingGeo, goldMat);
        pulseRing.rotation.x = Math.PI / 2;
        pulseRing.position.y = 0.35;
        group.add(pulseRing);
        pulsingRings.push(pulseRing);
      } else {
        const lockBody = new THREE.Mesh(lockBodyGeo, lockedMat);
        lockBody.position.y = 0.62;
        group.add(lockBody);
        const lockArc = new THREE.Mesh(lockArcGeo, lockedMat);
        lockArc.position.y = 0.82;
        group.add(lockArc);
      }

      world.add(group);
      pedestalGroups.push({ group, baseY: pos.y, stop });
    });

    // Ambient floating gold sparkles
    const sparklesGeo = new THREE.BufferGeometry();
    const sparklePositions = new Float32Array(56 * 3);
    for (let i = 0; i < 56; i += 1) {
      sparklePositions[i * 3] = (Math.random() - 0.5) * 24;
      sparklePositions[i * 3 + 1] = (Math.random() - 0.5) * 10;
      sparklePositions[i * 3 + 2] = (Math.random() - 0.5) * 14 - 3;
    }
    sparklesGeo.setAttribute("position", new THREE.BufferAttribute(sparklePositions, 3));
    scene.add(
      new THREE.Points(
        sparklesGeo,
        new THREE.PointsMaterial({ color: 0xfbb03b, size: 0.11, transparent: true, opacity: 0.8 }),
      ),
    );

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cameraDistance = Math.max(6.8, stops.length * 2.1 + 3.2);
    let orbitYaw = 0;
    let orbitPitch = 0.52;
    let isDragging = false;
    let draggedDistance = 0;
    let lastX = 0;
    let lastY = 0;
    let hoveredId: string | null = null;
    let isVisible = true;
    let rafId = 0;
    const startTime = performance.now();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const updateCamera = () => {
      camera.position.x = Math.sin(orbitYaw) * Math.cos(orbitPitch) * cameraDistance;
      camera.position.y = Math.sin(orbitPitch) * cameraDistance + 0.6;
      camera.position.z = Math.cos(orbitYaw) * Math.cos(orbitPitch) * cameraDistance;
      camera.lookAt(0, 0.25, 0);
    };

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      draggedDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e);
      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        draggedDistance += Math.abs(dx) + Math.abs(dy);
        orbitYaw -= dx * 0.008;
        orbitPitch = Math.max(0.22, Math.min(1.15, orbitPitch + dy * 0.006));
        lastX = e.clientX;
        lastY = e.clientY;
        if (reducedMotion) {
          updateCamera();
          renderer.render(scene, camera);
        }
        return;
      }

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      const hitStop = hits[0]?.object?.userData?.stop as StoryMapStop | undefined;
      hoveredId = hitStop?.id ?? null;
      renderer.domElement.style.cursor = hitStop
        ? hitStop.status === "locked"
          ? "not-allowed"
          : "pointer"
        : "grab";
      if (hitStop) {
        setSelectedStop((prev) => (prev?.id === hitStop.id ? prev : hitStop));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasClick = draggedDistance < 8;
      isDragging = false;
      if (!wasClick) return;

      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      const hitStop = hits[0]?.object?.userData?.stop as StoryMapStop | undefined;
      if (hitStop) {
        setSelectedStop((prev) => (prev?.id === hitStop.id ? prev : hitStop));
        if (hitStop.status !== "locked") {
          playRef.current("unlock");
          routerRef.current.push(`/student/missions/${hitStop.id}`);
        } else {
          playRef.current("wrong");
        }
      }
    };

    const animate = (now: number) => {
      if (!isVisible || document.hidden || reducedMotion) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const t = (now - startTime) * 0.001;

      updateCamera();

      for (const item of pedestalGroups) {
        const hoverLift = hoveredId === item.stop.id ? 0.22 : 0;
        const bob = Math.sin(t * 2 + item.stop.position) * 0.06;
        item.group.position.y += (item.baseY + bob + hoverLift - item.group.position.y) * 0.12;
      }

      for (const star of spinningStars) {
        star.rotation.y = t * 1.6;
        star.rotation.x = Math.sin(t * 1.2) * 0.25;
      }

      for (const ring of pulsingRings) {
        const s = 1 + Math.sin(t * 3.5) * 0.12;
        ring.scale.set(s, s, 1);
      }

      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (reducedMotion || rafId || !isVisible || document.hidden) return;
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
      else startLoop();
    };

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) startLoop();
        else stopLoop();
      },
      { threshold: 0.05 },
    );
    io.observe(container);

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    document.addEventListener("visibilitychange", onVisibility);

    updateCamera();
    renderer.render(scene, camera);
    if (!reducedMotion) startLoop();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (reducedMotion) renderer.render(scene, camera);
    };
    window.addEventListener("resize", onResize);

    return () => {
      stopLoop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      disposeObject3D(scene);
      renderer.dispose();
    };
  }, [stops]);

  if (webglFailed) return null;

  return (
    <div className="game-card-3d relative overflow-hidden rounded-3xl">
      <div
        ref={mountRef}
        className="h-[360px] w-full touch-none select-none sm:h-[430px]"
      />

      {/* Top-left 3D controls hint (opaque for zero GPU backdrop-blur readback) */}
      <div className="pointer-events-none absolute top-3 left-3 rounded-full border-2 border-[#DCE7F7] bg-white/95 px-3.5 py-1 text-[11px] font-extrabold text-[#7C2A90] shadow-xs">
        {t("controls3dHint")}
      </div>

      {/* Bottom HUD card for the hovered/selected 3D level */}
      {selectedStop ? (
        <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#DCE7F7] bg-white/95 px-4 py-3 shadow-lg">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-wider text-[#009B85] uppercase">
              <Sparkles aria-hidden className="size-3.5 text-[#F6921E]" />
              {t("chapterNumber", { number: formatNumber(selectedStop.position, locale) })} • +
              {formatNumber(selectedStop.xpReward, locale)} XP
            </p>
            <p className="truncate text-sm font-black text-[#1B1F3B]">{selectedStop.title}</p>
          </div>

          {selectedStop.status === "locked" ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#DCE7F7] bg-[#F1F5F9] px-3.5 py-2 text-xs font-bold text-[#525B7A]">
              <Lock aria-hidden className="size-3.5" />
              {t("status.locked")}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                play("unlock");
                router.push(`/student/missions/${selectedStop.id}`);
              }}
              className={`game-btn-3d px-4 py-2 text-xs ${
                selectedStop.status === "completed" ? "game-btn-emerald" : "game-btn-pink"
              }`}
            >
              {selectedStop.status === "completed" ? (
                <Check aria-hidden className="size-3.5 stroke-[3]" />
              ) : (
                <Play aria-hidden className="size-3.5 fill-current" />
              )}
              {t(`status.${selectedStop.status}`)}
              <ArrowRight aria-hidden className="size-3.5" />
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
