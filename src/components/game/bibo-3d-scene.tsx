"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RobotMascot } from "@/components/game/robot-mascot";

interface Bibo3DSceneProps {
  className?: string;
  /** Optional `.glb` URL (e.g. `/models/bibo-robot.glb` compiled with Sculta). */
  modelUrl?: string;
  mood?: "hero" | "happy" | "cheering";
}

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => disposeMaterial(m));
    } else if (mat) {
      disposeMaterial(mat);
    }
  });
}

function disposeMaterial(material: THREE.Material) {
  const matRecord = material as unknown as Record<string, unknown>;
  for (const val of Object.values(matRecord)) {
    if (val instanceof THREE.Texture) {
      val.dispose();
    }
  }
  material.dispose();
}

/**
 * Real interactive Three.js WebGL 3D Robot Mascot ("Bibo").
 * - Drag to rotate 360°, hover to make Bibo look at your cursor.
 * - Loads Sculta `.glb` model with clean procedural fallback & full GPU disposal.
 * - Skips WebGL init when hidden (e.g. `hidden sm:block`), pauses off-screen /
 *   on tab switch, caps mobile DPR at 1.5, and honors `prefers-reduced-motion`.
 */
export function Bibo3DScene({
  className = "h-56 w-56 sm:h-64 sm:w-64",
  modelUrl = "/models/bibo-robot.glb",
  mood = "hero",
}: Bibo3DSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Skip mounting a hidden WebGL context (e.g., `hidden sm:block` on mobile)
    if (container.clientWidth === 0 || container.clientHeight === 0) {
      return;
    }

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

    let disposed = false;
    const width = container.clientWidth || 240;
    const height = container.clientHeight || 240;
    const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 5.4);

    // Bright Creative Juniors studio lighting
    scene.add(new THREE.AmbientLight(0xfffdf8, 1.35));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const tealRim = new THREE.PointLight(0x009b85, 7, 12);
    tealRim.position.set(-3, 2, 2);
    scene.add(tealRim);

    const purpleRim = new THREE.PointLight(0x7c2a90, 6, 12);
    purpleRim.position.set(3, -1, 2.5);
    scene.add(purpleRim);

    const root = new THREE.Group();
    scene.add(root);

    // Build procedural 3D PBR Bibo robot (fallback while GLB loads)
    const buildProceduralBibo = () => {
      const robot = new THREE.Group();

      const tealBody = new THREE.MeshStandardMaterial({
        color: 0x009b85,
        metalness: 0.35,
        roughness: 0.25,
      });
      const armorPurple = new THREE.MeshStandardMaterial({
        color: 0x7c2a90,
        metalness: 0.35,
        roughness: 0.28,
      });
      const darkVisor = new THREE.MeshStandardMaterial({
        color: 0x1b1f3b,
        metalness: 0.75,
        roughness: 0.15,
      });
      const goldAccent = new THREE.MeshStandardMaterial({
        color: 0xf6921e,
        metalness: 0.55,
        roughness: 0.25,
      });
      const glowCyan = new THREE.MeshStandardMaterial({
        color: mood === "cheering" ? 0xfbb03b : 0x38bdf8,
        emissive: mood === "cheering" ? 0xf6921e : 0x0ea5e9,
        emissiveIntensity: 1.8,
        roughness: 0.15,
      });

      const head = new THREE.Group();
      head.position.y = 0.72;
      const headMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.68, 0.34, 12, 24),
        tealBody,
      );
      headMesh.rotation.z = Math.PI / 2;
      head.add(headMesh);

      const visor = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.28), darkVisor);
      visor.position.set(0, -0.02, 0.56);
      head.add(visor);

      const eyeGeo = new THREE.SphereGeometry(0.11, 14, 14);
      const leftEye = new THREE.Mesh(eyeGeo, glowCyan);
      leftEye.position.set(-0.27, 0.02, 0.7);
      leftEye.scale.set(1, 1.15, 0.5);
      head.add(leftEye);

      const rightEye = new THREE.Mesh(eyeGeo, glowCyan);
      rightEye.position.set(0.27, 0.02, 0.7);
      rightEye.scale.set(1, 1.15, 0.5);
      head.add(rightEye);

      const earGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.22, 16);
      const leftEar = new THREE.Mesh(earGeo, goldAccent);
      leftEar.rotation.z = Math.PI / 2;
      leftEar.position.set(-0.92, 0, 0);
      head.add(leftEar);

      const rightEar = new THREE.Mesh(earGeo, goldAccent);
      rightEar.rotation.z = Math.PI / 2;
      rightEar.position.set(0.92, 0, 0);
      head.add(rightEar);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.45, 10), tealBody);
      stem.position.set(0, 0.82, 0);
      head.add(stem);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), glowCyan);
      orb.position.set(0, 1.08, 0);
      head.add(orb);

      robot.add(head);

      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.46, 0.92, 20),
        armorPurple,
      );
      torso.position.y = -0.32;
      robot.add(torso);

      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 10, 20), goldAccent);
      coreRing.position.set(0, -0.28, 0.52);
      robot.add(coreRing);

      const coreGlow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), glowCyan);
      coreGlow.position.set(0, -0.28, 0.5);
      robot.add(coreGlow);

      const armGeo = new THREE.CapsuleGeometry(0.14, 0.48, 8, 14);
      const leftArm = new THREE.Mesh(armGeo, tealBody);
      leftArm.position.set(-0.78, -0.32, 0);
      leftArm.rotation.z = mood === "cheering" ? 2.4 : 0.25;
      robot.add(leftArm);

      const rightArm = new THREE.Mesh(armGeo, tealBody);
      rightArm.position.set(0.78, -0.32, 0);
      rightArm.rotation.z = mood === "cheering" ? -2.4 : -0.25;
      robot.add(rightArm);

      const hoverRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.055, 10, 28), glowCyan);
      hoverRing.rotation.x = Math.PI / 2;
      hoverRing.position.y = -1.02;
      robot.add(hoverRing);

      return { robot, leftEye, rightEye, leftArm, rightArm, hoverRing, orb };
    };

    const procedural = buildProceduralBibo();
    let usingProcedural = true;
    root.add(procedural.robot);

    // Orbiting mini sparkles
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(28 * 3);
    for (let i = 0; i < 28; i += 1) {
      const angle = (i / 28) * Math.PI * 2;
      const radius = 1.45 + (i % 4) * 0.28;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = ((i % 7) - 3) * 0.35;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({ color: 0xfbb03b, size: 0.09, transparent: true, opacity: 0.9 }),
    );
    scene.add(particles);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let targetRotY = 0;
    let targetRotX = 0;
    let dragRotY = 0;
    let isDragging = false;
    let lastX = 0;
    let isVisible = true;
    let rafId = 0;
    const startTime = performance.now();

    const renderStatic = () => {
      root.rotation.y = dragRotY + targetRotY;
      root.rotation.x = targetRotX;
      renderer.render(scene, camera);
    };

    // Load Sculta `.glb` model safely with disposed guard
    if (modelUrl) {
      const loader = new GLTFLoader();
      loader.load(
        modelUrl,
        (gltf) => {
          if (disposed) {
            disposeObject3D(gltf.scene);
            return;
          }
          root.remove(procedural.robot);
          disposeObject3D(procedural.robot);
          usingProcedural = false;
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          model.scale.setScalar(2.4 / maxDim);
          const center = box.getCenter(new THREE.Vector3());
          model.position.sub(center.multiplyScalar(2.4 / maxDim));
          root.add(model);
          if (reducedMotion) renderStatic();
        },
        undefined,
        () => {
          // Keep procedural 3D Bibo if GLB isn't present.
        },
      );
    }

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (isDragging) {
        dragRotY += (e.clientX - lastX) * 0.014;
        lastX = e.clientX;
        if (reducedMotion) renderStatic();
      } else if (!reducedMotion) {
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        targetRotY = nx * 0.45;
        targetRotX = ny * 0.22;
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      isDragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };

    const animate = (now: number) => {
      if (disposed || !isVisible || document.hidden || reducedMotion) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const t = (now - startTime) * 0.001;

      root.position.y = Math.sin(t * 2.2) * 0.14;
      root.rotation.y +=
        (dragRotY + targetRotY + Math.sin(t * 0.7) * 0.18 - root.rotation.y) * 0.08;
      root.rotation.x += (targetRotX - root.rotation.x) * 0.08;

      if (usingProcedural) {
        const blinkPhase = t % 3.5;
        const eyeScaleY = blinkPhase > 3.35 ? 0.15 : 1.15;
        procedural.leftEye.scale.y = eyeScaleY;
        procedural.rightEye.scale.y = eyeScaleY;
        procedural.hoverRing.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
        procedural.orb.scale.setScalar(1 + Math.sin(t * 3.2) * 0.12);
        if (mood === "cheering") {
          procedural.leftArm.rotation.z = 2.3 + Math.sin(t * 6) * 0.25;
          procedural.rightArm.rotation.z = -2.3 - Math.sin(t * 6) * 0.25;
        } else {
          procedural.leftArm.rotation.z = 0.25 + Math.sin(t * 2.2) * 0.08;
          procedural.rightArm.rotation.z = -0.25 - Math.sin(t * 2.2) * 0.08;
        }
      }

      particles.rotation.y = t * 0.35;
      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (disposed || reducedMotion || rafId || !isVisible || document.hidden) return;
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

    renderer.domElement.style.cursor = "grab";
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerUp);
    document.addEventListener("visibilitychange", onVisibility);

    if (reducedMotion) renderStatic();
    else startLoop();

    const onResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (reducedMotion) renderStatic();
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
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      disposeObject3D(scene);
      renderer.dispose();
    };
  }, [modelUrl, mood]);

  if (webglFailed) {
    return <RobotMascot mood={mood} size="lg" className={className} />;
  }

  return (
    <div
      ref={mountRef}
      title="Drag to spin 3D Bibo!"
      className={`relative shrink-0 touch-none select-none ${className}`}
    />
  );
}
