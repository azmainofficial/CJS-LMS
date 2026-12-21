/**
 * Zero-dependency Web Audio API synthesized game sound effects for Creative Juniors LMS.
 * Produces crisp, playful Nintendo/Duolingo-style tones without downloading MP3/WAV files.
 */

export type GameSfxName =
  | "click"
  | "pop"
  | "correct"
  | "wrong"
  | "fanfare"
  | "unlock"
  | "chirp";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  opts: {
    freq: number;
    endFreq?: number;
    duration: number;
    delay?: number;
    type?: OscillatorType;
    gain?: number;
  },
) {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();

  osc.type = opts.type ?? "triangle";
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), now + opts.duration);
  }

  const peak = opts.gain ?? 0.12;
  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.exponentialRampToValueAtTime(peak, now + 0.015);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + opts.duration + 0.02);
}

export function playGameSfx(name: GameSfxName): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (name) {
    case "click":
      playTone(ctx, { freq: 520, endFreq: 740, duration: 0.065, type: "sine", gain: 0.08 });
      break;
    case "pop":
      playTone(ctx, { freq: 380, endFreq: 660, duration: 0.085, type: "triangle", gain: 0.11 });
      break;
    case "chirp":
      playTone(ctx, { freq: 620, endFreq: 980, duration: 0.08, type: "sine", gain: 0.1 });
      playTone(ctx, { freq: 880, endFreq: 1240, duration: 0.09, delay: 0.075, type: "sine", gain: 0.09 });
      break;
    case "correct":
      playTone(ctx, { freq: 523.25, duration: 0.11, type: "triangle", gain: 0.12 });
      playTone(ctx, { freq: 659.25, duration: 0.13, delay: 0.09, type: "triangle", gain: 0.12 });
      playTone(ctx, { freq: 783.99, duration: 0.18, delay: 0.18, type: "triangle", gain: 0.13 });
      break;
    case "wrong":
      playTone(ctx, { freq: 240, endFreq: 165, duration: 0.16, type: "sawtooth", gain: 0.07 });
      playTone(ctx, { freq: 185, endFreq: 130, duration: 0.18, delay: 0.12, type: "sawtooth", gain: 0.06 });
      break;
    case "unlock":
      playTone(ctx, { freq: 440, duration: 0.1, type: "triangle", gain: 0.11 });
      playTone(ctx, { freq: 554.37, duration: 0.1, delay: 0.08, type: "triangle", gain: 0.11 });
      playTone(ctx, { freq: 659.25, duration: 0.12, delay: 0.16, type: "triangle", gain: 0.12 });
      playTone(ctx, { freq: 880, duration: 0.22, delay: 0.24, type: "sine", gain: 0.13 });
      break;
    case "fanfare":
      playTone(ctx, { freq: 523.25, duration: 0.1, type: "triangle", gain: 0.12 });
      playTone(ctx, { freq: 659.25, duration: 0.1, delay: 0.09, type: "triangle", gain: 0.12 });
      playTone(ctx, { freq: 783.99, duration: 0.12, delay: 0.18, type: "triangle", gain: 0.13 });
      playTone(ctx, { freq: 1046.5, duration: 0.32, delay: 0.28, type: "triangle", gain: 0.15 });
      break;
  }
}
