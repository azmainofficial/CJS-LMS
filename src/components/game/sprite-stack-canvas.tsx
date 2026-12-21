"use client";

import { useEffect, useRef } from "react";

export type SpriteStackPreset = "robot" | "trophy" | "gear" | "microchip";

interface SpriteStackCanvasProps {
  preset: SpriteStackPreset;
  size?: number;
  className?: string;
}

const PALETTE: Record<string, string> = {
  G: "#FBB03B", // Creative Juniors Gold
  D: "#C26A09", // Deep Tangerine
  E: "#009B85", // Creative Juniors Teal
  T: "#006C5C", // Deep Teal
  C: "#38BDF8", // Sky Cyan Glow
  B: "#0284C7", // Cobalt Blue
  V: "#7C2A90", // Creative Juniors Royal Purple
  K: "#1B1F3B", // Crisp Navy
  S: "#94A3B8", // Silver Pin
  W: "#FFFFFF", // White Highlight
};

// Each preset is an array of horizontal 2D slices from bottom (z=0) to top (z=N-1).
const VOXEL_PRESETS: Record<SpriteStackPreset, string[][]> = {
  trophy: [
    ["..DDDDD..", ".DDDDDDD.", ".DDDDDDD.", ".DDDDDDD.", ".DDDDDDD.", ".DDDDDDD.", "..DDDDD.."],
    ["...GGG...", "..GGGGG..", "..GGGGG..", "..GGGGG..", "..GGGGG..", "..GGGGG..", "...GGG..."],
    ["....G....", "...GGG...", "...GGG...", "...GGG...", "...GGG...", "...GGG...", "....G...."],
    ["....G....", "...GGG...", "...GGG...", "...GGG...", "...GGG...", "...GGG...", "....G...."],
    ["..GGGGG..", ".GGGGGGG.", ".GGGGGGG.", ".GGGGGGG.", ".GGGGGGG.", ".GGGGGGG.", "..GGGGG.."],
    [".GGGGGGG.", "GG.GGG.GG", "G..GGG..G", "G..GGG..G", "G..GGG..G", "GG.GGG.GG", ".GGGGGGG."],
    [".GGGGGGG.", "G..W.W..G", "G.......G", "G.......G", "G.......G", "G..W.W..G", ".GGGGGGG."],
    [".GGGGGGG.", "G.......G", "G.......G", "G.......G", "G.......G", "G.......G", ".GGGGGGG."],
  ],
  gear: [
    ["...TT....", ".T.TT.T..", "..TTTT...", "TTTTTTTT.", "..TTTT...", ".T.TT.T..", "...TT...."],
    ["...EE....", ".E.EE.E..", "..E..E...", "EEE..EEE.", "..E..E...", ".E.EE.E..", "...EE...."],
    ["...EE....", ".E.EE.E..", "..E..E...", "EEE..EEE.", "..E..E...", ".E.EE.E..", "...EE...."],
    ["...GG....", ".G.GG.G..", "..G..G...", "GGG..GGG.", "..G..G...", ".G.GG.G..", "...GG...."],
    ["...EE....", ".E.EE.E..", "..E..E...", "EEE..EEE.", "..E..E...", ".E.EE.E..", "...EE...."],
    ["...WW....", ".W.EE.W..", "..E..E...", "WEE..EEW.", "..E..E...", ".W.EE.W..", "...WW...."],
  ],
  microchip: [
    [".S.S.S.S.", "KKKKKKKKK", "KKKKKKKKK", "KKKKKKKKK", "KKKKKKKKK", "KKKKKKKKK", ".S.S.S.S."],
    [".S.S.S.S.", "KKKKKKKKK", "KCCCCCCCK", "KCGGGGCK.", "KCCCCCCCK", "KKKKKKKKK", ".S.S.S.S."],
    [".........", ".KKKKKKK.", ".KCCCCCK.", ".KCKKKCK.", ".KCCCCCK.", ".KKKKKKK.", "........."],
    [".........", ".KKKKKKK.", ".K.C.C.K.", ".KCGGCK..", ".K.C.C.K.", ".KKKKKKK.", "........."],
    [".........", "..GGGGG..", "..GCCCG..", "..GCWCG..", "..GCCCG..", "..GGGGG..", "........."],
  ],
  robot: [
    ["..CCCCC..", ".C.....C.", ".C.....C.", ".C.....C.", ".C.....C.", ".C.....C.", "..CCCCC.."],
    ["..VVVVV..", ".VVVVVVV.", ".VVVVVVV.", ".VVVVVVV.", ".VVVVVVV.", ".VVVVVVV.", "..VVVVV.."],
    ["..VVVVV..", ".VVVVVVV.", ".VVVVVVV.", ".VVVVVVV.", ".VVVVVVV.", ".VVCCCV..", "..VVVVV.."],
    ["...KKK...", "..KKKKK..", "..KKKKK..", "..KKKKK..", "..KKKKK..", "..KKKKK..", "...KKK..."],
    [".GEEEEEG.", ".EEEEEEE.", ".EEEEEEE.", ".EEEEEEE.", ".EEEEEEE.", ".EKKKKKE.", ".GEEEEEG."],
    [".GEEEEEG.", ".EEEEEEE.", ".EEEEEEE.", ".EEEEEEE.", ".EEEEEEE.", ".EKCKCKE.", ".GEEEEEG."],
    ["..EEEEE..", ".EEEEEEE.", ".EEEEEEE.", ".EEEEEEE.", ".EEEEEEE.", ".EWWWWWE.", "..EEEEE.."],
    ["....C....", "...CCC...", "...CWC...", "...CCC...", "....C....", ".........", "........."],
  ],
};

/**
 * Pure 2D-Canvas Sprite-Stacking Pseudo-3D Renderer (60 FPS on any phone, zero WebGL!).
 * - Pre-renders each voxel slice into an offscreen canvas once on mount (16 drawImage/frame).
 * - Uses delta-time rotation (consistent across 60Hz/120Hz displays).
 * - Pauses automatically when off-screen or backgrounded and honors `prefers-reduced-motion`.
 */
export function SpriteStackCanvas({
  preset,
  size = 96,
  className = "",
}: SpriteStackCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    const slices = VOXEL_PRESETS[preset];
    const gridH = slices[0].length;
    const gridW = slices[0][0].length;
    const voxelPx = (size * 0.56) / Math.max(gridW, gridH);
    const sliceLift = Math.max(2.2, size * 0.036);

    // Pre-render each voxel slice into an offscreen canvas once
    const slicePxW = Math.ceil(gridW * voxelPx + 2);
    const slicePxH = Math.ceil(gridH * voxelPx + 2);
    const sliceBitmaps: HTMLCanvasElement[] = slices.map((slice) => {
      const off = document.createElement("canvas");
      off.width = Math.ceil(slicePxW * dpr);
      off.height = Math.ceil(slicePxH * dpr);
      const octx = off.getContext("2d");
      if (octx) {
        octx.scale(dpr, dpr);
        for (let r = 0; r < gridH; r += 1) {
          const row = slice[r];
          for (let c = 0; c < gridW; c += 1) {
            const color = PALETTE[row[c]];
            if (!color) continue;
            octx.fillStyle = color;
            octx.fillRect(1 + c * voxelPx, 1 + r * voxelPx, voxelPx + 0.6, voxelPx + 0.6);
          }
        }
      }
      return off;
    });

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let angle = 0.55;
    let isDragging = false;
    let lastX = 0;
    let isVisible = true;
    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = () => {
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const baseY = size * 0.66;

      // Ground shadow
      ctx.fillStyle = "rgba(27, 31, 59, 0.18)";
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 6, size * 0.28, size * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Draw pre-rendered stacked slices bottom → top
      for (let z = 0; z < sliceBitmaps.length; z += 1) {
        const bmp = sliceBitmaps[z];
        const yOffset = baseY - z * sliceLift;
        for (let sub = 0; sub < 2; sub += 1) {
          ctx.save();
          ctx.translate(cx, yOffset - sub * (sliceLift * 0.5));
          ctx.scale(1, 0.58);
          ctx.rotate(angle);
          ctx.drawImage(bmp, -slicePxW / 2, -slicePxH / 2, slicePxW, slicePxH);
          ctx.restore();
        }
      }
      ctx.restore();
    };

    const tick = (now: number) => {
      if (!isVisible || document.hidden || reducedMotion) {
        rafId = 0;
        return;
      }
      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      if (!isDragging) angle += dt * 0.96;
      drawFrame();
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (reducedMotion || rafId || !isVisible || document.hidden) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!isDragging) return;
      angle += (e.clientX - lastX) * 0.025;
      lastX = e.clientX;
      if (reducedMotion) drawFrame();
    };
    const onUp = (e: PointerEvent) => {
      isDragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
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
    io.observe(canvas);

    canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    document.addEventListener("visibilitychange", onVisibility);

    drawFrame();
    if (!reducedMotion) startLoop();

    return () => {
      stopLoop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
    };
  }, [preset, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      aria-label={`Spinning 3D voxel ${preset}`}
      title="Drag to spin!"
      className={`shrink-0 touch-none select-none ${className}`}
    />
  );
}
