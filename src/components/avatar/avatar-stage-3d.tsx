"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  AvatarRenderer,
  BACKDROP_PALETTE,
  HAIR_COLOR_PALETTE,
  OUTFIT_PALETTE,
  SKIN_PALETTE,
} from "@/components/avatar/avatar-renderer";
import type { AvatarConfig } from "@/lib/validation/avatar";

export type AvatarEmote = "idle" | "wave" | "jump" | "spin" | "dance";

interface AvatarStage3DProps {
  config: AvatarConfig;
  emote: AvatarEmote;
  emoteNonce: number;
  viewBack?: boolean;
  className?: string;
}

function disposeGroup(root: THREE.Object3D) {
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

/** Builds 3D face details (eyes, brows, mouth, blush) for each `AVATAR_CATALOG.faces` option. */
function buildFaceMesh(face: AvatarConfig["face"]): THREE.Group {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({
    color: 0xf472b6,
    transparent: true,
    opacity: 0.45,
  });

  // Soft rosy cheeks on all faces
  const cheekGeo = new THREE.CircleGeometry(0.062, 10);
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, blushMat);
    cheek.position.set(side * 0.25, -0.07, 0.384);
    g.add(cheek);
  }

  const addStandardEye = (side: -1 | 1, y = 0.04) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), darkMat);
    eye.position.set(side * 0.17, y, 0.37);
    eye.scale.set(1, 1.15, 0.4);
    g.add(eye);
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), whiteMat);
    sp.position.set(side * 0.17 + 0.018, y + 0.024, 0.394);
    g.add(sp);
  };

  if (face === "face-happy") {
    addStandardEye(-1);
    addStandardEye(1);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 8, 16, Math.PI), darkMat);
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.08, 0.386);
    g.add(smile);
  } else if (face === "face-wink") {
    addStandardEye(-1);
    const winkArc = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.022, 8, 14, Math.PI), darkMat);
    winkArc.position.set(0.17, 0.02, 0.386);
    g.add(winkArc);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 8, 16, Math.PI), darkMat);
    smile.rotation.z = Math.PI + 0.12;
    smile.position.set(0.01, -0.08, 0.386);
    g.add(smile);
  } else if (face === "face-star") {
    const goldMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const redMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const starGeo = new THREE.OctahedronGeometry(0.072, 0);
    for (const side of [-1, 1]) {
      const star = new THREE.Mesh(starGeo, goldMat);
      star.scale.set(1, 1, 0.35);
      star.position.set(side * 0.17, 0.04, 0.388);
      g.add(star);
    }
    const grin = new THREE.Mesh(new THREE.CircleGeometry(0.11, 14, Math.PI, Math.PI), redMat);
    grin.position.set(0, -0.075, 0.387);
    g.add(grin);
  } else if (face === "face-cool") {
    addStandardEye(-1, 0.03);
    addStandardEye(1, 0.03);
    const browGeo = new THREE.BoxGeometry(0.15, 0.028, 0.02);
    const browL = new THREE.Mesh(browGeo, darkMat);
    browL.position.set(-0.17, 0.13, 0.386);
    browL.rotation.z = -0.14;
    const browR = new THREE.Mesh(browGeo, darkMat);
    browR.position.set(0.17, 0.13, 0.386);
    browR.rotation.z = 0.18;
    g.add(browL, browR);
    const smirk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.02), darkMat);
    smirk.position.set(0.03, -0.11, 0.386);
    smirk.rotation.z = 0.2;
    g.add(smirk);
  } else if (face === "face-excited") {
    for (const side of [-1, 1]) {
      const happyArc = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.024, 8, 14, Math.PI), darkMat);
      happyArc.position.set(side * 0.17, 0.02, 0.386);
      g.add(happyArc);
    }
    const bigGrin = new THREE.Mesh(new THREE.CircleGeometry(0.125, 16, Math.PI, Math.PI), whiteMat);
    bigGrin.position.set(0, -0.07, 0.388);
    g.add(bigGrin);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 8, 16, Math.PI), darkMat);
    rim.rotation.z = Math.PI;
    rim.position.set(0, -0.07, 0.389);
    g.add(rim);
  } else if (face === "face-focused") {
    addStandardEye(-1, 0.025);
    addStandardEye(1, 0.025);
    const browGeo = new THREE.BoxGeometry(0.15, 0.03, 0.02);
    const browL = new THREE.Mesh(browGeo, darkMat);
    browL.position.set(-0.17, 0.12, 0.386);
    browL.rotation.z = -0.22;
    const browR = new THREE.Mesh(browGeo, darkMat);
    browR.position.set(0.17, 0.12, 0.386);
    browR.rotation.z = 0.22;
    g.add(browL, browR);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.026, 0.02), darkMat);
    mouth.position.set(0, -0.11, 0.386);
    g.add(mouth);
  } else if (face === "face-cat") {
    addStandardEye(-1);
    addStandardEye(1);
    const wL = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.02, 8, 12, Math.PI), darkMat);
    wL.rotation.z = Math.PI;
    wL.position.set(-0.055, -0.09, 0.386);
    const wR = wL.clone();
    wR.position.x = 0.055;
    g.add(wL, wR);
  } else {
    // face-cyber: glowing cyan robot optics
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const housingGeo = new THREE.BoxGeometry(0.2, 0.11, 0.03);
    const glowGeo = new THREE.BoxGeometry(0.14, 0.045, 0.035);
    for (const side of [-1, 1]) {
      const box = new THREE.Mesh(housingGeo, darkMat);
      box.position.set(side * 0.17, 0.04, 0.384);
      const glow = new THREE.Mesh(glowGeo, cyanMat);
      glow.position.set(side * 0.17, 0.04, 0.389);
      g.add(box, glow);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 8, 14, Math.PI), cyanMat);
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.09, 0.387);
    g.add(smile);
  }

  return g;
}

/** Builds the 3D stylized hair mesh tinted with `hairColor`. */
function buildHairMesh(
  hair: AvatarConfig["hair"],
  hairColor: AvatarConfig["hairColor"],
): THREE.Group {
  const g = new THREE.Group();
  const palette = HAIR_COLOR_PALETTE[hairColor] ?? HAIR_COLOR_PALETTE.jet;
  const mat = new THREE.MeshStandardMaterial({
    color: palette.hex,
    roughness: 0.45,
  });

  if (hair === "hair-1") {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.84), mat);
    top.position.set(0, 0.36, -0.02);
    g.add(top);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.54, 0.22), mat);
    back.position.set(0, 0.08, -0.34);
    g.add(back);
    const bang = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.14, 0.16), mat);
    bang.position.set(0.05, 0.26, 0.36);
    bang.rotation.z = -0.1;
    g.add(bang);
  } else if (hair === "hair-2") {
    const puffs = [
      [0, 0.42, 0, 0.28],
      [-0.3, 0.36, 0.06, 0.24],
      [0.3, 0.36, 0.06, 0.24],
      [-0.22, 0.36, -0.24, 0.24],
      [0.22, 0.36, -0.24, 0.24],
      [0, 0.32, -0.32, 0.24],
      [-0.36, 0.18, -0.1, 0.2],
      [0.36, 0.18, -0.1, 0.2],
    ] as const;
    for (const [x, y, z, r] of puffs) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
      puff.position.set(x, y, z);
      g.add(puff);
    }
  } else if (hair === "hair-3") {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, 0.86), mat);
    top.position.set(0, 0.36, -0.02);
    g.add(top);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 0.24), mat);
    back.position.set(0, 0.0, -0.34);
    g.add(back);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.56), mat);
    sideL.position.set(-0.4, 0.02, -0.08);
    g.add(sideL);
    const sideR = sideL.clone();
    sideR.position.x = 0.4;
    g.add(sideR);
  } else if (hair === "hair-4") {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.2, 0.8), mat);
    base.position.set(0, 0.32, -0.02);
    g.add(base);
    const spikeGeo = new THREE.ConeGeometry(0.16, 0.42, 4);
    const spikeCoords = [
      [0, 0.52, 0.12, 0.18, 0],
      [-0.24, 0.48, 0.08, 0.15, 0.35],
      [0.24, 0.48, 0.08, 0.15, -0.35],
      [-0.18, 0.48, -0.2, -0.2, 0.25],
      [0.18, 0.48, -0.2, -0.2, -0.25],
    ] as const;
    for (const [x, y, z, rx, rz] of spikeCoords) {
      const sp = new THREE.Mesh(spikeGeo, mat);
      sp.position.set(x, y, z);
      sp.rotation.set(rx, 0, rz);
      g.add(sp);
    }
  } else if (hair === "hair-5") {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.22, 0.82), mat);
    cap.position.set(0, 0.34, -0.02);
    g.add(cap);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.45, 0.22), mat);
    back.position.set(0, 0.1, -0.33);
    g.add(back);
    const bunGeo = new THREE.SphereGeometry(0.24, 12, 12);
    const bunL = new THREE.Mesh(bunGeo, mat);
    bunL.position.set(-0.46, 0.42, -0.06);
    g.add(bunL);
    const bunR = new THREE.Mesh(bunGeo, mat);
    bunR.position.set(0.46, 0.42, -0.06);
    g.add(bunR);
  } else if (hair === "hair-6") {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.84), mat);
    top.position.set(0.04, 0.36, -0.02);
    top.rotation.z = -0.08;
    g.add(top);
    const sweep = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.24), mat);
    sweep.position.set(0.14, 0.27, 0.34);
    sweep.rotation.z = -0.22;
    g.add(sweep);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.5, 0.22), mat);
    back.position.set(0, 0.08, -0.34);
    g.add(back);
  } else if (hair === "hair-7") {
    // High Ponytail
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.22, 0.82), mat);
    cap.position.set(0, 0.35, -0.02);
    g.add(cap);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.48, 0.2), mat);
    back.position.set(0, 0.1, -0.34);
    g.add(back);
    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.04, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xff4d6d, roughness: 0.3 }),
    );
    tie.position.set(0, 0.3, -0.45);
    g.add(tie);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.72, 10), mat);
    tail.position.set(0, 0.02, -0.58);
    tail.rotation.x = 0.28;
    g.add(tail);
  } else if (hair === "hair-8") {
    // Twin Pigtails
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.82), mat);
    cap.position.set(0, 0.35, -0.02);
    g.add(cap);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.46, 0.2), mat);
    back.position.set(0, 0.1, -0.34);
    g.add(back);
    const tieMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
    for (const side of [-1, 1]) {
      const tie = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), tieMat);
      tie.position.set(side * 0.46, 0.16, -0.08);
      g.add(tie);
      const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.66, 10), mat);
      braid.position.set(side * 0.5, -0.15, -0.08);
      braid.rotation.z = side * 0.12;
      g.add(braid);
    }
  } else if (hair === "hair-9") {
    // Cozy Hijab / Headscarf wrap framing the blocky head cleanly
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.26, 0.9), mat);
    top.position.set(0, 0.35, -0.03);
    g.add(top);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.84, 0.28), mat);
    back.position.set(0, -0.02, -0.35);
    g.add(back);
    const sideGeo = new THREE.BoxGeometry(0.18, 0.82, 0.82);
    for (const side of [-1, 1]) {
      const sidePanel = new THREE.Mesh(sideGeo, mat);
      sidePanel.position.set(side * 0.41, -0.02, -0.04);
      g.add(sidePanel);
    }
    const drape = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.24, 0.72), mat);
    drape.position.set(0, -0.44, 0.04);
    g.add(drape);
  } else {
    // hair-10: Short Buzz Fade
    const buzz = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.79), mat);
    buzz.position.set(0, 0.34, -0.02);
    g.add(buzz);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.34, 0.14), mat);
    back.position.set(0, 0.16, -0.34);
    g.add(back);
  }

  return g;
}

/** Builds the 3D head/face accessory mesh for `AVATAR_CATALOG.accessories`. */
function buildAccessoryMesh(accessory: AvatarConfig["accessory"]): THREE.Group | null {
  if (!accessory) return null;
  const g = new THREE.Group();

  if (accessory === "glasses-1") {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.35,
      roughness: 0.1,
    });
    const rimGeo = new THREE.TorusGeometry(0.145, 0.025, 8, 18);
    const lensGeo = new THREE.CircleGeometry(0.13, 16);

    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(rimGeo, frameMat);
      rim.position.set(side * 0.18, 0.02, 0.415);
      g.add(rim);
      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(side * 0.18, 0.02, 0.41);
      g.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.03), frameMat);
    bridge.position.set(0, 0.03, 0.415);
    g.add(bridge);
  } else if (accessory === "cap-1") {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xff2e63, roughness: 0.3 });
    const brimMat = new THREE.MeshStandardMaterial({ color: 0xc21242, roughness: 0.32 });
    const badgeMat = new THREE.MeshStandardMaterial({
      color: 0xffd43b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.2,
    });
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.3, 0.92), redMat);
    crown.position.set(0, 0.45, -0.02);
    g.add(crown);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.07, 0.5), brimMat);
    brim.position.set(0, 0.33, 0.49);
    g.add(brim);
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), badgeMat);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 0.46, 0.45);
    g.add(emblem);
  } else if (accessory === "headphones-1") {
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x00a2ff, roughness: 0.25 });
    const cupMat = new THREE.MeshStandardMaterial({ color: 0x0077cc, roughness: 0.28 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.055, 8, 24, Math.PI), bandMat);
    band.position.set(0, 0.12, 0);
    g.add(band);
    const cupGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.14, 14);
    const padGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 14);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(side * 0.51, 0.03, 0);
      g.add(cup);
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.z = Math.PI / 2;
      pad.position.set(side * 0.43, 0.03, 0);
      g.add(pad);
    }
  } else if (accessory === "goggles-1") {
    // Brass Maker Welding Goggles resting on forehead
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.55,
      roughness: 0.25,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.1,
    });
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.12, 0.86), strapMat);
    strap.position.set(0, 0.3, -0.01);
    g.add(strap);
    const cupGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.14, 16);
    const lensGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.155, 16);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(cupGeo, brassMat);
      cup.rotation.x = Math.PI / 2;
      cup.position.set(side * 0.18, 0.3, 0.41);
      g.add(cup);
      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(side * 0.18, 0.3, 0.415);
      g.add(lens);
    }
  } else if (accessory === "shades-1") {
    // Cool Pixel Sunglasses
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.15 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (const side of [-1, 1]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.17, 0.05), darkMat);
      frame.position.set(side * 0.18, 0.04, 0.415);
      g.add(frame);
      const glint = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.055), glintMat);
      glint.position.set(side * 0.18 - 0.05, 0.07, 0.418);
      glint.rotation.z = -0.45;
      g.add(glint);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.045), darkMat);
    bar.position.set(0, 0.09, 0.415);
    g.add(bar);
  } else if (accessory === "antenna-1") {
    // Bibo Robot Antenna Headband
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x00a2ff, roughness: 0.25 });
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      roughness: 0.15,
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.04, 8, 20, Math.PI), blueMat);
    band.position.set(0, 0.14, 0.02);
    g.add(band);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.36, 10), blueMat);
    stem.position.set(0, 0.72, 0.02);
    g.add(stem);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), orbMat);
    orb.position.set(0, 0.94, 0.02);
    g.add(orb);
  } else if (accessory === "beanie-1") {
    // Cozy Coder Beanie
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.65 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x5b21b6, roughness: 0.7 });
    const pomMat = new THREE.MeshStandardMaterial({ color: 0xc4b5fd, roughness: 0.75 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), bodyMat);
    dome.position.set(0, 0.34, -0.02);
    dome.scale.set(1, 0.9, 1);
    g.add(dome);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.9), cuffMat);
    cuff.position.set(0, 0.34, -0.02);
    g.add(cuff);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), pomMat);
    pom.position.set(0, 0.82, -0.04);
    g.add(pom);
  } else if (accessory === "visor-1") {
    // Holographic AR Visor (Lv. 2)
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.72,
      roughness: 0.1,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.14), visorMat);
    shield.position.set(0, 0.04, 0.42);
    g.add(shield);
    const sideGeo = new THREE.BoxGeometry(0.06, 0.12, 0.64);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(sideGeo, frameMat);
      arm.position.set(side * 0.41, 0.04, 0.12);
      g.add(arm);
    }
  } else if (accessory === "crown-1") {
    // Golden Circuit Crown (Lv. 3)
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.3,
      metalness: 0.65,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.18, 12), goldMat);
    ring.position.set(0, 0.56, 0);
    g.add(ring);
    const spikeGeo = new THREE.ConeGeometry(0.1, 0.24, 4);
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(spikeGeo, goldMat);
      spike.position.set(Math.cos(ang) * 0.34, 0.74, Math.sin(ang) * 0.34);
      g.add(spike);
    }
    const gemColors = [0x00a2ff, 0xef4444, 0x10b981];
    for (let i = 0; i < 3; i += 1) {
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.06, 0),
        new THREE.MeshBasicMaterial({ color: gemColors[i] }),
      );
      gem.position.set((i - 1) * 0.18, 0.57, 0.39);
      g.add(gem);
    }
  }

  return g;
}

/** Builds 3D Back Gear mounted behind the torso (`pack-1`, `jetpack-1`, `cape-1`, `wings-1`, `drone-1`, `shield-1`). */
function buildBackGearMesh(backGear: AvatarConfig["backGear"]): {
  group: THREE.Group;
  droneNode: THREE.Object3D | null;
} | null {
  if (!backGear) return null;
  const g = new THREE.Group();
  let droneNode: THREE.Object3D | null = null;

  if (backGear === "pack-1") {
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x009b85, roughness: 0.4 });
    const pocketMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 });
    const zipMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.86, 0.36), bagMat);
    body.position.set(0, 0.02, -0.44);
    g.add(body);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.12), pocketMat);
    pocket.position.set(0, -0.16, -0.65);
    g.add(pocket);
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.05), zipMat);
    zip.position.set(0, 0.04, -0.65);
    g.add(zip);
  } else if (backGear === "jetpack-1") {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.28, metalness: 0.2 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.6 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.66, 0.22), metalMat);
    core.position.set(0, 0.05, -0.36);
    g.add(core);
    const tankGeo = new THREE.CylinderGeometry(0.17, 0.19, 0.84, 14);
    const nozzleGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.18, 12);
    const flameGeo = new THREE.ConeGeometry(0.12, 0.32, 10);
    for (const side of [-1, 1]) {
      const tank = new THREE.Mesh(tankGeo, redMat);
      tank.position.set(side * 0.28, 0.06, -0.48);
      g.add(tank);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), metalMat);
      cap.position.set(side * 0.28, 0.48, -0.48);
      g.add(cap);
      const nozzle = new THREE.Mesh(nozzleGeo, metalMat);
      nozzle.position.set(side * 0.28, -0.42, -0.48);
      g.add(nozzle);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.rotation.x = Math.PI;
      flame.position.set(side * 0.28, -0.66, -0.48);
      g.add(flame);
    }
  } else if (backGear === "cape-1") {
    const capeMat = new THREE.MeshStandardMaterial({
      color: 0x6d28d9,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.38, 0.07), capeMat);
    cloth.position.set(0, -0.22, -0.38);
    cloth.rotation.x = 0.16;
    g.add(cloth);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 0.12), trimMat);
    collar.position.set(0, 0.46, -0.29);
    g.add(collar);
  } else if (backGear === "wings-1") {
    // Glowing Holographic Cyber Wings (Lv. 2)
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.82,
      roughness: 0.15,
    });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 });
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.18), hubMat);
    hub.position.set(0, 0.12, -0.34);
    g.add(hub);
    for (const side of [-1, 1]) {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.06), wingMat);
      upper.position.set(side * 0.62, 0.32, -0.46);
      upper.rotation.set(0, -side * 0.35, side * 0.34);
      g.add(upper);
      const lower = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.24, 0.06), wingMat);
      lower.position.set(side * 0.5, -0.02, -0.44);
      lower.rotation.set(0, -side * 0.3, -side * 0.2);
      g.add(lower);
    }
  } else if (backGear === "drone-1") {
    // Floating Mini-Bot Companion hovering over right shoulder
    const drone = new THREE.Group();
    drone.position.set(0.96, 0.82, -0.08);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.32, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x00a2ff, roughness: 0.25 }),
    );
    drone.add(body);
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.18, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x0f172a }),
    );
    screen.position.z = 0.17;
    drone.add(screen);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeMat);
      eye.position.set(side * 0.075, 0, 0.195);
      drone.add(eye);
    }
    const ant = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff }),
    );
    ant.position.y = 0.22;
    drone.add(ant);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    tip.position.y = 0.3;
    drone.add(tip);
    g.add(drone);
    droneNode = drone;
  } else if (backGear === "shield-1") {
    // Golden Gear Emblem Shield (Lv. 3)
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.6,
      roughness: 0.22,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      metalness: 0.5,
      roughness: 0.2,
    });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x00a2ff, roughness: 0.25 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.1, 6), goldMat);
    plate.rotation.x = Math.PI / 2;
    plate.position.set(0, 0.05, -0.38);
    g.add(plate);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 18), rimMat);
    ring.position.set(0, 0.05, -0.44);
    g.add(ring);
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), coreMat);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 0.05, -0.45);
    g.add(emblem);
  }

  return { group: g, droneNode };
}

/**
 * Interactive OG Roblox 3D Character Dressing Room Stage!
 * Renders a classic blocky R6-inspired Roblox avatar standing on a glowing studded turntable
 * pedestal. Updates live across all 8 customization layers (skin, face, hair + hair color,
 * outfit, head gear, back gear, studio backdrop) without recreating WebGL.
 */
export function AvatarStage3D({
  config,
  emote,
  emoteNonce,
  viewBack = false,
  className = "h-[330px] w-full sm:h-[380px]",
}: AvatarStage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const sceneRefs = useRef<{
    skinMat: THREE.MeshStandardMaterial;
    outfitMainMat: THREE.MeshStandardMaterial;
    outfitAccentMat: THREE.MeshStandardMaterial;
    pantsMat: THREE.MeshStandardMaterial;
    shoesMat: THREE.MeshStandardMaterial;
    pedBaseMat: THREE.MeshStandardMaterial;
    rimLight: THREE.DirectionalLight;
    faceSlot: THREE.Group;
    hairSlot: THREE.Group;
    accSlot: THREE.Group;
    backSlot: THREE.Group;
    droneRef: { current: THREE.Object3D | null };
    viewBackRef: { current: boolean };
    emoteState: { type: AvatarEmote; startedAt: number };
    renderOnce: () => void;
    syncViewBack: (back: boolean) => void;
  } | null>(null);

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
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    const width = container.clientWidth || 340;
    const height = container.clientHeight || 360;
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
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(0, 1.38, 6.45);
    camera.lookAt(0, 0.78, 0);

    // Bright Toy Studio 3-Point Lighting
    scene.add(new THREE.HemisphereLight(0xffffff, 0x7ec8f8, 1.25));
    const key = new THREE.DirectionalLight(0xfffef8, 1.95);
    key.position.set(4, 8, 6);
    key.castShadow = true;
    const shadowRes = window.innerWidth < 768 ? 512 : 1024;
    key.shadow.mapSize.set(shadowRes, shadowRes);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 22;
    key.shadow.camera.left = -4;
    key.shadow.camera.right = 4;
    key.shadow.camera.top = 5;
    key.shadow.camera.bottom = -3;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.025;
    scene.add(key);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    // OG Roblox Studded Turntable Pedestal
    const stageRoot = new THREE.Group();
    scene.add(stageRoot);

    const pedBaseMat = new THREE.MeshStandardMaterial({ color: 0x00a2ff, roughness: 0.25 });
    const pedTopMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22 });
    const pedGrassMat = new THREE.MeshStandardMaterial({ color: 0x2ce66b, roughness: 0.3 });
    const studMat = new THREE.MeshStandardMaterial({ color: 0x4bf585, roughness: 0.25 });
    const goldRingMat = new THREE.MeshStandardMaterial({
      color: 0xffd43b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      metalness: 0.45,
      roughness: 0.2,
    });

    const pedBottom = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.62, 0.3, 24), pedBaseMat);
    pedBottom.position.y = -0.68;
    stageRoot.add(pedBottom);

    const pedMid = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.44, 0.18, 24), pedTopMat);
    pedMid.position.y = -0.45;
    stageRoot.add(pedMid);

    const pedGrass = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.26, 0.14, 24), pedGrassMat);
    pedGrass.position.y = -0.3;
    stageRoot.add(pedGrass);

    const studGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10);
    for (let s = 0; s < 8; s += 1) {
      const ang = (s / 8) * Math.PI * 2;
      const stud = new THREE.Mesh(studGeo, studMat);
      stud.position.set(Math.cos(ang) * 0.98, -0.21, Math.sin(ang) * 0.98);
      stageRoot.add(stud);
    }

    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.055, 10, 40), goldRingMat);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = -0.52;
    stageRoot.add(glowRing);

    // Blocky R6 Roblox Character Rig
    const character = new THREE.Group();
    character.position.y = -0.22;
    stageRoot.add(character);

    const skinMat = new THREE.MeshStandardMaterial({ color: SKIN_PALETTE["skin-1"].hex, roughness: 0.38 });
    const outfitMainMat = new THREE.MeshStandardMaterial({ color: 0x008ae6, roughness: 0.35 });
    const outfitAccentMat = new THREE.MeshStandardMaterial({ color: 0x9ce4ff, roughness: 0.3 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.5 });
    const shoesMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });

    const buildLeg = (x: number) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(x, 0.86, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.44), pantsMat);
      thigh.position.y = -0.36;
      legPivot.add(thigh);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.52), shoesMat);
      shoe.position.set(0, -0.77, 0.04);
      legPivot.add(shoe);
      return legPivot;
    };
    const leftLeg = buildLeg(-0.24);
    const rightLeg = buildLeg(0.24);
    character.add(leftLeg, rightLeg);

    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 1.38;
    character.add(torsoGroup);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.04, 0.52), outfitMainMat);
    torsoGroup.add(torso);

    const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 0.54), outfitAccentMat);
    chestStripe.position.y = 0.06;
    torsoGroup.add(chestStripe);

    const chestBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), goldRingMat);
    chestBadge.rotation.x = Math.PI / 2;
    chestBadge.position.set(0.24, 0.28, 0.26);
    torsoGroup.add(chestBadge);

    const backSlot = new THREE.Group();
    torsoGroup.add(backSlot);

    const buildArm = (x: number) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(x, 1.82, 0);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.66, 0.42), outfitMainMat);
      sleeve.position.y = -0.32;
      armPivot.add(sleeve);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.44), outfitAccentMat);
      cuff.position.y = -0.66;
      armPivot.add(cuff);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.38), skinMat);
      hand.position.y = -0.82;
      armPivot.add(hand);
      return armPivot;
    };
    const leftArm = buildArm(-0.69);
    const rightArm = buildArm(0.69);
    character.add(leftArm, rightArm);

    const headGroup = new THREE.Group();
    headGroup.position.y = 2.34;
    character.add(headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.18, 12), skinMat);
    neck.position.y = -0.38;
    headGroup.add(neck);

    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.76), skinMat);
    headGroup.add(headMesh);

    const faceSlot = new THREE.Group();
    const hairSlot = new THREE.Group();
    const accSlot = new THREE.Group();
    headGroup.add(faceSlot, hairSlot, accSlot);

    stageRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !(obj.material instanceof THREE.MeshBasicMaterial)) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    // Orbiting sparkles around pedestal
    const sparkPointsGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      const r = 1.65 + (i % 3) * 0.35;
      sparkPos[i * 3] = Math.cos(a) * r;
      sparkPos[i * 3 + 1] = 0.2 + (i % 5) * 0.55;
      sparkPos[i * 3 + 2] = Math.sin(a) * r;
    }
    sparkPointsGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
    const sparkles = new THREE.Points(
      sparkPointsGeo,
      new THREE.PointsMaterial({ color: 0xffd43b, size: 0.1, transparent: true, opacity: 0.9 }),
    );
    scene.add(sparkles);

    let dragRotY = -0.22;
    let isDragging = false;
    let lastX = 0;

    const droneRef: { current: THREE.Object3D | null } = { current: null };
    const viewBackRef = { current: false };
    const emoteState: { type: AvatarEmote; startedAt: number } = {
      type: "idle",
      startedAt: performance.now(),
    };

    const renderOnce = () => {
      renderer.render(scene, camera);
    };

    const syncViewBack = (back: boolean) => {
      viewBackRef.current = back;
      if (reducedMotion) {
        stageRoot.rotation.y = dragRotY + (back ? Math.PI : 0);
        renderOnce();
      }
    };

    sceneRefs.current = {
      skinMat,
      outfitMainMat,
      outfitAccentMat,
      pantsMat,
      shoesMat,
      pedBaseMat,
      rimLight,
      faceSlot,
      hairSlot,
      accSlot,
      backSlot,
      droneRef,
      viewBackRef,
      emoteState,
      renderOnce,
      syncViewBack,
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      dragRotY += (e.clientX - lastX) * 0.015;
      lastX = e.clientX;
      if (reducedMotion) {
        stageRoot.rotation.y = dragRotY + (viewBackRef.current ? Math.PI : 0);
        renderOnce();
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      isDragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let isVisible = true;
    let rafId = 0;
    const startTime = performance.now();

    const animate = (now: number) => {
      if (!isVisible || document.hidden || reducedMotion) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const t = (now - startTime) * 0.001;
      const emoteAge = (now - emoteState.startedAt) * 0.001;

      const baseYaw = dragRotY + (viewBackRef.current ? Math.PI : 0);
      let targetYaw = baseYaw + Math.sin(t * 0.7) * 0.18;
      if (emoteState.type === "spin" && emoteAge < 1.15) {
        targetYaw = baseYaw + (emoteAge / 1.15) * Math.PI * 2;
      }
      stageRoot.rotation.y += (targetYaw - stageRoot.rotation.y) * 0.14;

      if (emoteState.type === "jump" && emoteAge < 0.9) {
        const arc = Math.sin((emoteAge / 0.9) * Math.PI);
        character.position.y = -0.22 + arc * 0.75;
        leftArm.rotation.z = -arc * 2.4;
        rightArm.rotation.z = arc * 2.4;
        leftLeg.rotation.x = arc * 0.35;
        rightLeg.rotation.x = -arc * 0.35;
        torsoGroup.rotation.z = 0;
      } else if (emoteState.type === "wave" && emoteAge < 1.6) {
        character.position.y = -0.22 + Math.sin(t * 2.6) * 0.03;
        rightArm.rotation.z = 2.65 + Math.sin(emoteAge * 14) * 0.35;
        leftArm.rotation.z = -0.14;
        leftLeg.rotation.x = 0;
        rightLeg.rotation.x = 0;
        torsoGroup.rotation.z = 0;
      } else if (emoteState.type === "dance" && emoteAge < 2.2) {
        const beat = Math.sin(emoteAge * 10);
        character.position.y = -0.22 + Math.abs(beat) * 0.22;
        leftArm.rotation.z = -0.9 + beat * 0.85;
        rightArm.rotation.z = 0.9 + beat * 0.85;
        leftLeg.rotation.x = beat * 0.38;
        rightLeg.rotation.x = -beat * 0.38;
        torsoGroup.rotation.z = beat * 0.09;
      } else {
        character.position.y = -0.22 + Math.sin(t * 2.4) * 0.03;
        leftArm.rotation.z = -0.12 + Math.sin(t * 2.0) * 0.06;
        rightArm.rotation.z = 0.12 - Math.sin(t * 2.0) * 0.06;
        leftLeg.rotation.x = 0;
        rightLeg.rotation.x = 0;
        torsoGroup.rotation.z = 0;
      }

      if (droneRef.current) {
        droneRef.current.position.y = 0.82 + Math.sin(t * 3.4) * 0.12;
        droneRef.current.rotation.y = Math.sin(t * 1.8) * 0.25;
      }

      headGroup.rotation.y = Math.sin(t * 1.4) * 0.12;
      glowRing.rotation.z = t * 0.6;
      sparkles.rotation.y = t * 0.3;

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

    renderer.domElement.style.cursor = "grab";
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerUp);
    document.addEventListener("visibilitychange", onVisibility);

    stageRoot.rotation.y = dragRotY;
    renderOnce();
    if (!reducedMotion) startLoop();

    const onResize = () => {
      if (!container) return;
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
      stopLoop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      sceneRefs.current = null;
      disposeGroup(scene);
      renderer.dispose();
    };
  }, []);

  // Apply live customization changes across all 8 layers
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const skin = SKIN_PALETTE[config.skin] ?? SKIN_PALETTE["skin-1"];
    const outfit = OUTFIT_PALETTE[config.outfit] ?? OUTFIT_PALETTE["outfit-1"];
    const bg = BACKDROP_PALETTE[config.backdrop] ?? BACKDROP_PALETTE.sky;

    refs.skinMat.color.setHex(skin.hex);
    refs.outfitMainMat.color.setHex(outfit.hex);
    refs.outfitAccentMat.color.setHex(outfit.accentHex);
    refs.pantsMat.color.setHex(outfit.pants);
    refs.shoesMat.color.setHex(outfit.shoes);
    refs.pedBaseMat.color.setHex(bg.pedestalHex);
    refs.rimLight.color.setHex(bg.rimHex);

    const replaceSlot = (slot: THREE.Group, next: THREE.Object3D | null) => {
      while (slot.children.length > 0) {
        const child = slot.children[0];
        slot.remove(child);
        disposeGroup(child);
      }
      if (next) {
        next.traverse((obj) => {
          if (obj instanceof THREE.Mesh && !(obj.material instanceof THREE.MeshBasicMaterial)) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        slot.add(next);
      }
    };

    replaceSlot(refs.faceSlot, buildFaceMesh(config.face));
    replaceSlot(refs.hairSlot, buildHairMesh(config.hair, config.hairColor));
    replaceSlot(refs.accSlot, buildAccessoryMesh(config.accessory));

    const back = buildBackGearMesh(config.backGear);
    refs.droneRef.current = back?.droneNode ?? null;
    replaceSlot(refs.backSlot, back?.group ?? null);

    refs.renderOnce();
  }, [config]);

  // Sync back-view flip (renders immediately on demand under reduced motion)
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.syncViewBack(viewBack);
  }, [viewBack]);

  // Trigger Wave / Jump / Spin / Dance emotes
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.emoteState.type = emote;
    refs.emoteState.startedAt = performance.now();
  }, [emote, emoteNonce]);

  if (webglFailed) {
    return (
      <div className={`flex items-center justify-center ${className}`}>
        <AvatarRenderer
          avatar={config}
          size="xl"
          className="border-4 border-[#00A2FF] shadow-lg"
        />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      title="Drag 360° to spin your Roblox avatar!"
      className={`relative touch-none select-none ${className}`}
    />
  );
}
