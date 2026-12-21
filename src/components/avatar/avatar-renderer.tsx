import { useId } from "react";
import {
  normalizeAvatar,
  type AvatarConfig,
} from "@/lib/validation/avatar";

export const SKIN_PALETTE: Record<
  AvatarConfig["skin"],
  { face: string; shade: string; hex: number }
> = {
  "skin-1": { face: "#FCE0C8", shade: "#E7BEA0", hex: 0xfce0c8 },
  "skin-2": { face: "#F3C7A2", shade: "#DBA77E", hex: 0xf3c7a2 },
  "skin-3": { face: "#E2AA7B", shade: "#C68B5B", hex: 0xe2aa7b },
  "skin-4": { face: "#C98B5B", shade: "#AA6E41", hex: 0xc98b5b },
  "skin-5": { face: "#B27446", shade: "#935A2F", hex: 0xb27446 },
  "skin-6": { face: "#8D5531", shade: "#703E1F", hex: 0x8d5531 },
  "skin-7": { face: "#6B3E25", shade: "#512C17", hex: 0x6b3e25 },
  "skin-8": { face: "#4B2A1A", shade: "#351B0F", hex: 0x4b2a1a },
  "skin-9": { face: "#FFD43B", shade: "#E6B21A", hex: 0xffd43b }, // Classic OG Roblox Yellow
  "skin-10": { face: "#7AF2D8", shade: "#45C9AE", hex: 0x7af2d8 }, // Cyber Mint Bot
};

export const HAIR_COLOR_PALETTE: Record<
  AvatarConfig["hairColor"],
  { main: string; highlight: string; hex: number }
> = {
  jet: { main: "#1C1F2A", highlight: "#363D52", hex: 0x1c1f2a },
  espresso: { main: "#3B2314", highlight: "#5C3A24", hex: 0x3b2314 },
  chestnut: { main: "#6F3F24", highlight: "#945B38", hex: 0x6f3f24 },
  honey: { main: "#D9A441", highlight: "#F5CA6E", hex: 0xd9a441 },
  auburn: { main: "#B8422B", highlight: "#DF674D", hex: 0xb8422b },
  navy: { main: "#1E3A8A", highlight: "#3B82F6", hex: 0x1e3a8a },
  teal: { main: "#008B78", highlight: "#2DD4BF", hex: 0x008b78 },
  violet: { main: "#6D28D9", highlight: "#A78BFA", hex: 0x6d28d9 },
  coral: { main: "#E11D62", highlight: "#FB7185", hex: 0xe11d62 },
  silver: { main: "#94A3B8", highlight: "#E2E8F0", hex: 0x94a3b8 },
};

export const OUTFIT_PALETTE: Record<
  AvatarConfig["outfit"],
  { main: string; accent: string; pants: number; shoes: number; hex: number; accentHex: number }
> = {
  "outfit-1": { main: "#008AE6", accent: "#9CE4FF", pants: 0x1e3a5f, shoes: 0xffffff, hex: 0x008ae6, accentHex: 0x9ce4ff },
  "outfit-2": { main: "#F8FAFC", accent: "#0EA5E9", pants: 0x334155, shoes: 0x00b06f, hex: 0xf8fafc, accentHex: 0x0ea5e9 },
  "outfit-3": { main: "#7C3AED", accent: "#FFD43B", pants: 0x1e1b4b, shoes: 0xff4d6d, hex: 0x7c3aed, accentHex: 0xffd43b },
  "outfit-4": { main: "#F97316", accent: "#FDE047", pants: 0x1d4ed8, shoes: 0x78350f, hex: 0xf97316, accentHex: 0xfde047 },
  "outfit-5": { main: "#00A86B", accent: "#86F7C7", pants: 0x0f172a, shoes: 0x00a2ff, hex: 0x00a86b, accentHex: 0x86f7c7 },
  "outfit-6": { main: "#DC2626", accent: "#FDE68A", pants: 0x44403c, shoes: 0xd97706, hex: 0xdc2626, accentHex: 0xfde68a },
  "outfit-7": { main: "#18181B", accent: "#22D3EE", pants: 0x09090b, shoes: 0x06b6d4, hex: 0x18181b, accentHex: 0x22d3ee },
  "outfit-8": { main: "#F59E0B", accent: "#1E3A8A", pants: 0x1e293b, shoes: 0xfef08a, hex: 0xf59e0b, accentHex: 0x1e3a8a },
  "outfit-9": { main: "#E2E8F0", accent: "#F97316", pants: 0xcbd5e1, shoes: 0x334155, hex: 0xe2e8f0, accentHex: 0xf97316 },
  "outfit-10": { main: "#EAB308", accent: "#7C3AED", pants: 0x312e81, shoes: 0xfef08a, hex: 0xeab308, accentHex: 0x7c3aed },
};

export const BACKDROP_PALETTE: Record<
  AvatarConfig["backdrop"],
  {
    top: string;
    bottom: string;
    ring: string;
    stageClass: string;
    rimHex: number;
    pedestalHex: number;
  }
> = {
  sky: {
    top: "#3BB9FF",
    bottom: "#DCF4FF",
    ring: "#93C5FD",
    stageClass: "from-[#3BB9FF] via-[#8CD9FF] to-[#DFF5FF]",
    rimHex: 0x38bdf8,
    pedestalHex: 0x00a2ff,
  },
  lab: {
    top: "#009B85",
    bottom: "#CCFBF1",
    ring: "#5EEAD4",
    stageClass: "from-[#008C78] via-[#34D399] to-[#D1FAE5]",
    rimHex: 0x2dd4bf,
    pedestalHex: 0x009b85,
  },
  space: {
    top: "#1E1B4B",
    bottom: "#4C1D95",
    ring: "#A78BFA",
    stageClass: "from-[#17143A] via-[#3B1E7A] to-[#6D28D9]",
    rimHex: 0xc084fc,
    pedestalHex: 0x7c3aed,
  },
  sunset: {
    top: "#FF5E7E",
    bottom: "#FDE68A",
    ring: "#FDBA74",
    stageClass: "from-[#FF5E7E] via-[#FB923C] to-[#FEF08A]",
    rimHex: 0xfb923c,
    pedestalHex: 0xf97316,
  },
  circuit: {
    top: "#0F172A",
    bottom: "#0E7490",
    ring: "#22D3EE",
    stageClass: "from-[#0B1120] via-[#0F4C5C] to-[#0891B2]",
    rimHex: 0x22d3ee,
    pedestalHex: 0x06b6d4,
  },
  meadow: {
    top: "#22C55E",
    bottom: "#DCFCE7",
    ring: "#86EFAC",
    stageClass: "from-[#16A34A] via-[#4ADE80] to-[#DCFCE7]",
    rimHex: 0x4ade80,
    pedestalHex: 0x16a34a,
  },
  candy: {
    top: "#EC4899",
    bottom: "#E0E7FF",
    ring: "#F9A8D4",
    stageClass: "from-[#F472B6] via-[#C084FC] to-[#E0E7FF]",
    rimHex: 0xf472b6,
    pedestalHex: 0xec4899,
  },
  gold: {
    top: "#D97706",
    bottom: "#FEF9C3",
    ring: "#FACC15",
    stageClass: "from-[#D97706] via-[#FACC15] to-[#FEF9C3]",
    rimHex: 0xfacc15,
    pedestalHex: 0xeab308,
  },
};

const SIZE_CLASS = {
  sm: "size-10",
  md: "size-14",
  lg: "size-20",
  xl: "size-36",
} as const;

interface AvatarRendererProps {
  avatar?: Partial<AvatarConfig> | null;
  size?: keyof typeof SIZE_CLASS;
  className?: string;
}

/**
 * Layered 2D cartoon avatar renderer (docs/04, docs/08 §8 M6).
 * Renders all 8 modular layers cleanly via SVG with instance-scoped gradient IDs
 * so it stays razor-sharp and instant even on budget mobile phones.
 */
export function AvatarRenderer({
  avatar,
  size = "md",
  className = "",
}: AvatarRendererProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const cfg = normalizeAvatar(avatar);

  const skin = SKIN_PALETTE[cfg.skin] ?? SKIN_PALETTE["skin-1"];
  const hairCol = HAIR_COLOR_PALETTE[cfg.hairColor] ?? HAIR_COLOR_PALETTE.jet;
  const outfit = OUTFIT_PALETTE[cfg.outfit] ?? OUTFIT_PALETTE["outfit-1"];
  const bg = BACKDROP_PALETTE[cfg.backdrop] ?? BACKDROP_PALETTE.sky;

  const gradId = `av-bg-${uid}`;
  const clipId = `av-clip-${uid}`;

  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label="Student avatar"
      className={`shrink-0 rounded-full ${SIZE_CLASS[size]} ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={bg.top} />
          <stop offset="100%" stopColor={bg.bottom} />
        </linearGradient>
        <clipPath id={clipId}>
          <circle cx="60" cy="60" r="56.5" />
        </clipPath>
      </defs>

      {/* Layer 1: Backdrop Circle */}
      <circle cx="60" cy="60" r="57.5" fill={`url(#${gradId})`} stroke={bg.ring} strokeWidth="3" />

      <g clipPath={`url(#${clipId})`}>
        {/* Subtle decorative pattern per backdrop */}
        {cfg.backdrop === "space" ? (
          <g fill="#FFFFFF" opacity="0.75">
            <circle cx="22" cy="24" r="1.5" />
            <circle cx="96" cy="28" r="1.8" />
            <circle cx="28" cy="48" r="1.1" />
            <circle cx="99" cy="52" r="1.3" />
            <circle cx="42" cy="14" r="1.2" />
            <circle cx="80" cy="16" r="1.5" />
          </g>
        ) : null}
        {cfg.backdrop === "circuit" ? (
          <g stroke="#22D3EE" strokeWidth="1.2" opacity="0.28" fill="none">
            <path d="M12 34 H28 L34 28" />
            <path d="M108 38 H92 L86 32" />
            <path d="M14 70 H26" />
            <path d="M106 72 H94" />
            <circle cx="34" cy="28" r="2" fill="#22D3EE" />
            <circle cx="86" cy="32" r="2" fill="#22D3EE" />
          </g>
        ) : null}
        {cfg.backdrop === "gold" ? (
          <g fill="#FFFFFF" opacity="0.7">
            <path d="M22 28 L24 23 L26 28 L31 30 L26 32 L24 37 L22 32 L17 30 Z" />
            <path d="M94 24 L95.5 20 L97 24 L101 25.5 L97 27 L95.5 31 L94 27 L90 25.5 Z" />
          </g>
        ) : null}

        {/* Layer 2: Back Gear Silhouette (peeking behind shoulders/head) */}
        {cfg.backGear === "cape-1" ? (
          <path
            d="M28 84 L12 118 L108 118 L92 84 Z"
            fill="#6D28D9"
            stroke="#FACC15"
            strokeWidth="2.5"
          />
        ) : null}
        {cfg.backGear === "wings-1" ? (
          <g>
            <path
              d="M42 84 C18 68, 8 44, 16 32 C28 38, 38 56, 48 76 Z"
              fill="#38BDF8"
              fillOpacity="0.82"
              stroke="#E0F2FE"
              strokeWidth="2"
            />
            <path
              d="M78 84 C102 68, 112 44, 104 32 C92 38, 82 56, 72 76 Z"
              fill="#38BDF8"
              fillOpacity="0.82"
              stroke="#E0F2FE"
              strokeWidth="2"
            />
          </g>
        ) : null}
        {cfg.backGear === "jetpack-1" ? (
          <g>
            <rect x="20" y="68" width="14" height="32" rx="6" fill="#EF4444" stroke="#CBD5E1" strokeWidth="2" />
            <rect x="86" y="68" width="14" height="32" rx="6" fill="#EF4444" stroke="#CBD5E1" strokeWidth="2" />
            <path d="M22 100 L27 114 L32 100 Z" fill="#FACC15" />
            <path d="M88 100 L93 114 L98 100 Z" fill="#FACC15" />
          </g>
        ) : null}
        {cfg.backGear === "pack-1" ? (
          <g>
            <rect x="22" y="74" width="12" height="28" rx="5" fill="#009B85" stroke="#0F172A" strokeWidth="1.5" />
            <rect x="86" y="74" width="12" height="28" rx="5" fill="#009B85" stroke="#0F172A" strokeWidth="1.5" />
          </g>
        ) : null}
        {cfg.backGear === "shield-1" ? (
          <circle
            cx="60"
            cy="92"
            r="34"
            fill="#F59E0B"
            stroke="#FEF08A"
            strokeWidth="3.5"
          />
        ) : null}

        {/* Layer 3: Hair Back Layer (for long styles, ponytail, pigtails, hijab) */}
        {cfg.hair === "hair-3" ? (
          <path
            d="M27 72 C25 34, 38 18, 60 18 C82 18, 95 34, 93 72 Z"
            fill={hairCol.main}
          />
        ) : null}
        {cfg.hair === "hair-7" ? (
          <g fill={hairCol.main}>
            <ellipse cx="90" cy="40" rx="11" ry="18" transform="rotate(-18 90 40)" />
            <circle cx="84" cy="28" r="5" fill="#FF4D6D" />
          </g>
        ) : null}
        {cfg.hair === "hair-8" ? (
          <g fill={hairCol.main}>
            <ellipse cx="26" cy="64" rx="8.5" ry="18" transform="rotate(10 26 64)" />
            <ellipse cx="94" cy="64" rx="8.5" ry="18" transform="rotate(-10 94 64)" />
            <circle cx="30" cy="48" r="3.5" fill="#FACC15" />
            <circle cx="90" cy="48" r="3.5" fill="#FACC15" />
          </g>
        ) : null}
        {cfg.hair === "hair-9" ? (
          /* Cozy Hijab outer wrap */
          <path
            d="M25 84 C23 36, 34 17, 60 17 C86 17, 97 36, 95 84 C84 92, 36 92, 25 84 Z"
            fill={hairCol.main}
          />
        ) : null}

        {/* Layer 4: Outfit / Shoulders */}
        <path
          d="M22 118 C24 88, 38 79, 60 79 C82 79, 96 88, 98 118 Z"
          fill={outfit.main}
        />
        {/* Outfit-specific trim */}
        {cfg.outfit === "outfit-2" ? (
          <>
            <path d="M47 80 L60 100 L73 80" fill="#0EA5E9" opacity="0.22" />
            <path d="M47 80 L60 100 L73 80" fill="none" stroke={outfit.accent} strokeWidth="3.5" strokeLinecap="round" />
            <line x1="60" y1="100" x2="60" y2="118" stroke="#CBD5E1" strokeWidth="2" />
          </>
        ) : cfg.outfit === "outfit-4" ? (
          <>
            <rect x="40" y="81" width="7" height="35" fill="#1D4ED8" />
            <rect x="73" y="81" width="7" height="35" fill="#1D4ED8" />
            <rect x="38" y="96" width="44" height="22" rx="4" fill="#1D4ED8" />
            <circle cx="43.5" cy="99" r="2.6" fill={outfit.accent} />
            <circle cx="76.5" cy="99" r="2.6" fill={outfit.accent} />
          </>
        ) : cfg.outfit === "outfit-7" ? (
          <>
            <path d="M40 82 Q60 95 80 82" fill="none" stroke={outfit.accent} strokeWidth="5" strokeLinecap="round" />
            <path d="M48 98 L60 108 L72 98" fill="none" stroke={outfit.accent} strokeWidth="2.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path
              d="M46 82 L60 96 L74 82"
              fill="none"
              stroke={outfit.accent}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="60" cy="103" r="4" fill={outfit.accent} />
          </>
        )}

        {/* Backpack straps over shoulders */}
        {cfg.backGear === "pack-1" || cfg.backGear === "jetpack-1" ? (
          <g stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" opacity="0.7">
            <line x1="41" y1="84" x2="39" y2="115" />
            <line x1="79" y1="84" x2="81" y2="115" />
          </g>
        ) : null}

        {/* Layer 5: Neck, Ears & Head */}
        <rect x="51" y="70" width="18" height="15" rx="7" fill={skin.shade} />
        {cfg.hair !== "hair-9" ? (
          <>
            <circle cx="31" cy="56" r="7" fill={skin.face} />
            <circle cx="89" cy="56" r="7" fill={skin.face} />
          </>
        ) : null}
        <rect x="33" y="28" width="54" height="52" rx="25" fill={skin.face} />

        {/* Hijab inner face framing drape */}
        {cfg.hair === "hair-9" ? (
          <>
            <path
              d="M32 54 C32 28, 44 21, 60 21 C76 21, 88 28, 88 54 C85 37, 74 33, 60 33 C46 33, 35 37, 32 54 Z"
              fill={hairCol.main}
            />
            <path
              d="M32 76 Q60 94 88 76 L92 94 Q60 105 28 94 Z"
              fill={hairCol.main}
            />
            <path
              d="M36 78 Q60 92 84 78"
              fill="none"
              stroke={hairCol.highlight}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        ) : null}

        {/* Cheeks */}
        <ellipse cx="43" cy="61" rx="4.5" ry="2.4" fill="#F472B6" opacity="0.35" />
        <ellipse cx="77" cy="61" rx="4.5" ry="2.4" fill="#F472B6" opacity="0.35" />

        {/* Layer 6: Face Expression */}
        {cfg.face === "face-happy" ? (
          <g>
            <circle cx="48" cy="53" r="3.6" fill="#1E293B" />
            <circle cx="72" cy="53" r="3.6" fill="#1E293B" />
            <circle cx="49.2" cy="51.8" r="1.2" fill="#FFFFFF" />
            <circle cx="73.2" cy="51.8" r="1.2" fill="#FFFFFF" />
            <path d="M50 64 Q60 72 70 64" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
          </g>
        ) : cfg.face === "face-wink" ? (
          <g>
            <circle cx="48" cy="53" r="3.6" fill="#1E293B" />
            <circle cx="49.2" cy="51.8" r="1.2" fill="#FFFFFF" />
            <path d="M67 53 Q72 48.5 77 53" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
            <path d="M51 64 Q61 72 71 63" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
          </g>
        ) : cfg.face === "face-star" ? (
          <g>
            <path d="M48 48 L49.6 51.6 L53.5 52 L50.5 54.4 L51.4 58 L48 56 L44.6 58 L45.5 54.4 L42.5 52 L46.4 51.6 Z" fill="#F59E0B" />
            <path d="M72 48 L73.6 51.6 L77.5 52 L74.5 54.4 L75.4 58 L72 56 L68.6 58 L69.5 54.4 L66.5 52 L70.4 51.6 Z" fill="#F59E0B" />
            <path d="M49 63 Q60 73 71 63 Z" fill="#EF4444" stroke="#1E293B" strokeWidth="2.2" strokeLinejoin="round" />
          </g>
        ) : cfg.face === "face-cool" ? (
          <g>
            <line x1="43" y1="46.5" x2="53" y2="48" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="67" y1="48" x2="77" y2="46" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="48" cy="53.5" r="3.4" fill="#1E293B" />
            <circle cx="72" cy="53.5" r="3.4" fill="#1E293B" />
            <circle cx="49" cy="52.4" r="1.1" fill="#FFFFFF" />
            <circle cx="73" cy="52.4" r="1.1" fill="#FFFFFF" />
            <path d="M53 66 Q63 68 71 62.5" fill="none" stroke="#1E293B" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        ) : cfg.face === "face-excited" ? (
          <g>
            <path d="M43.5 54 Q48 48.5 52.5 54" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
            <path d="M67.5 54 Q72 48.5 76.5 54" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
            <path d="M49 62 Q60 75 71 62 Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" strokeLinejoin="round" />
          </g>
        ) : cfg.face === "face-focused" ? (
          <g>
            <line x1="43" y1="47.5" x2="53" y2="49.5" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="77" y1="47.5" x2="67" y2="49.5" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="48" cy="54" r="3.3" fill="#1E293B" />
            <circle cx="72" cy="54" r="3.3" fill="#1E293B" />
            <circle cx="49" cy="53" r="1.1" fill="#FFFFFF" />
            <circle cx="73" cy="53" r="1.1" fill="#FFFFFF" />
            <path d="M53 65.5 Q60 68.5 67 65.5" fill="none" stroke="#1E293B" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        ) : cfg.face === "face-cat" ? (
          <g>
            <circle cx="48" cy="53" r="3.8" fill="#1E293B" />
            <circle cx="72" cy="53" r="3.8" fill="#1E293B" />
            <circle cx="49.4" cy="51.6" r="1.4" fill="#FFFFFF" />
            <circle cx="73.4" cy="51.6" r="1.4" fill="#FFFFFF" />
            <path d="M51 64 Q55.5 68 60 64 Q64.5 68 69 64" fill="none" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        ) : (
          /* face-cyber */
          <g>
            <rect x="41" y="48.5" width="14" height="8" rx="4" fill="#0F172A" />
            <rect x="65" y="48.5" width="14" height="8" rx="4" fill="#0F172A" />
            <rect x="44" y="51" width="8" height="3" rx="1.5" fill="#22D3EE" />
            <rect x="68" y="51" width="8" height="3" rx="1.5" fill="#22D3EE" />
            <path d="M51 65 Q60 70 69 65" fill="none" stroke="#0E7490" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        )}

        {/* Layer 7: Hair Front Layer */}
        {cfg.hair === "hair-1" ? (
          <path
            d="M31 48 C30 24, 46 18, 60 18 C74 18, 90 24, 89 48 C82 36, 72 34, 60 35 C48 34, 38 36, 31 48 Z"
            fill={hairCol.main}
          />
        ) : null}
        {cfg.hair === "hair-2" ? (
          <g fill={hairCol.main}>
            <circle cx="40" cy="30" r="12" />
            <circle cx="53" cy="24" r="13" />
            <circle cx="67" cy="24" r="13" />
            <circle cx="80" cy="30" r="12" />
            <circle cx="34" cy="40" r="9" />
            <circle cx="86" cy="40" r="9" />
          </g>
        ) : null}
        {cfg.hair === "hair-3" ? (
          <path
            d="M31 48 C31 24, 44 19, 60 19 C76 19, 89 24, 89 48 C81 36, 72 34, 60 34 C48 34, 39 36, 31 48 Z"
            fill={hairCol.main}
          />
        ) : null}
        {cfg.hair === "hair-4" ? (
          <path
            d="M32 45 L38 22 L49 30 L60 15 L71 30 L82 22 L88 45 C78 36, 42 36, 32 45 Z"
            fill={hairCol.main}
          />
        ) : null}
        {cfg.hair === "hair-5" ? (
          <g fill={hairCol.main}>
            <circle cx="30" cy="28" r="11" />
            <circle cx="90" cy="28" r="11" />
            <path d="M33 46 C33 24, 47 20, 60 20 C73 20, 87 24, 87 46 C77 35, 43 35, 33 46 Z" />
          </g>
        ) : null}
        {cfg.hair === "hair-6" ? (
          <path
            d="M31 49 C30 22, 48 16, 65 18 C82 20, 91 31, 89 48 C81 36, 64 32, 46 39 C40 41, 35 44, 31 49 Z"
            fill={hairCol.main}
          />
        ) : null}
        {cfg.hair === "hair-7" ? (
          <path
            d="M32 46 C32 23, 46 19, 60 19 C74 19, 88 23, 88 46 C79 34, 41 34, 32 46 Z"
            fill={hairCol.main}
          />
        ) : null}
        {cfg.hair === "hair-8" ? (
          <path
            d="M32 48 C32 23, 45 19, 60 19 C75 19, 88 23, 88 48 C80 35, 68 33, 60 36 C52 33, 40 35, 32 48 Z"
            fill={hairCol.main}
          />
        ) : null}
        {cfg.hair === "hair-10" ? (
          <path
            d="M34 42 C35 26, 47 22, 60 22 C73 22, 85 26, 86 42 C78 34, 42 34, 34 42 Z"
            fill={hairCol.main}
          />
        ) : null}

        {/* Floating Mini-Bot Drone (rendered on top-right so it floats visibly!) */}
        {cfg.backGear === "drone-1" ? (
          <g transform="translate(88, 70)">
            <rect x="0" y="4" width="18" height="13" rx="4" fill="#00A2FF" stroke="#FFFFFF" strokeWidth="1.5" />
            <rect x="3" y="7.5" width="12" height="6" rx="2" fill="#0F172A" />
            <circle cx="6.5" cy="10.5" r="1.4" fill="#38BDF8" />
            <circle cx="11.5" cy="10.5" r="1.4" fill="#38BDF8" />
            <line x1="9" y1="4" x2="9" y2="0.5" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="9" cy="0" r="1.8" fill="#FACC15" />
          </g>
        ) : null}

        {/* Layer 8: Head & Face Accessories */}
        {cfg.accessory === "glasses-1" ? (
          <g fill="none" stroke="#0F172A" strokeWidth="2.8">
            <circle cx="48" cy="53" r="8.5" fill="#FFFFFF" fillOpacity="0.22" />
            <circle cx="72" cy="53" r="8.5" fill="#FFFFFF" fillOpacity="0.22" />
            <line x1="56.5" y1="53" x2="63.5" y2="53" />
          </g>
        ) : null}
        {cfg.accessory === "cap-1" ? (
          <g>
            <path d="M31 37 C34 17, 86 17, 89 37 Z" fill="#EF4444" />
            <rect x="27" y="34" width="66" height="7" rx="3.5" fill="#B91C1C" />
            <circle cx="60" cy="27" r="4" fill="#FDE047" />
          </g>
        ) : null}
        {cfg.accessory === "headphones-1" ? (
          <g>
            <path
              d="M29 54 C29 21, 91 21, 91 54"
              fill="none"
              stroke="#0EA5E9"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <rect x="23" y="47" width="9" height="18" rx="4.5" fill="#0284C7" />
            <rect x="88" y="47" width="9" height="18" rx="4.5" fill="#0284C7" />
          </g>
        ) : null}
        {cfg.accessory === "goggles-1" ? (
          <g>
            <rect x="31" y="32" width="58" height="6" rx="3" fill="#78350F" />
            <circle cx="48" cy="35" r="8.5" fill="#38BDF8" stroke="#D97706" strokeWidth="3.2" />
            <circle cx="72" cy="35" r="8.5" fill="#38BDF8" stroke="#D97706" strokeWidth="3.2" />
            <circle cx="45.5" cy="32.5" r="2.2" fill="#FFFFFF" opacity="0.7" />
            <circle cx="69.5" cy="32.5" r="2.2" fill="#FFFFFF" opacity="0.7" />
          </g>
        ) : null}
        {cfg.accessory === "shades-1" ? (
          <g>
            <rect x="37" y="47" width="21" height="12" rx="3" fill="#0F172A" />
            <rect x="62" y="47" width="21" height="12" rx="3" fill="#0F172A" />
            <rect x="57" y="50" width="6" height="3.5" fill="#0F172A" />
            <line x1="41" y1="50" x2="46" y2="55" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
            <line x1="66" y1="50" x2="71" y2="55" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
          </g>
        ) : null}
        {cfg.accessory === "antenna-1" ? (
          <g>
            <path d="M35 34 C42 24, 78 24, 85 34" fill="none" stroke="#00A2FF" strokeWidth="4" strokeLinecap="round" />
            <line x1="60" y1="26" x2="60" y2="12" stroke="#00A2FF" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="60" cy="11" r="5" fill="#FACC15" stroke="#FFFFFF" strokeWidth="1.5" />
          </g>
        ) : null}
        {cfg.accessory === "beanie-1" ? (
          <g>
            <path d="M31 38 C32 16, 88 16, 89 38 Z" fill="#7C3AED" />
            <circle cx="60" cy="16" r="5.5" fill="#A78BFA" />
            <rect x="30" y="33" width="60" height="8" rx="4" fill="#5B21B6" />
          </g>
        ) : null}
        {cfg.accessory === "visor-1" ? (
          <g>
            <rect
              x="36"
              y="46"
              width="48"
              height="14"
              rx="7"
              fill="#06B6D4"
              fillOpacity="0.65"
              stroke="#67E8F9"
              strokeWidth="2.5"
            />
            <line x1="42" y1="51" x2="78" y2="51" stroke="#ECFEFF" strokeWidth="2" opacity="0.8" />
          </g>
        ) : null}
        {cfg.accessory === "crown-1" ? (
          <g>
            <path
              d="M38 33 L41 16 L51 24 L60 12 L69 24 L79 16 L82 33 Z"
              fill="#FACC15"
              stroke="#B45309"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="60" cy="25" r="2.8" fill="#00A2FF" />
            <circle cx="48" cy="28" r="2" fill="#EF4444" />
            <circle cx="72" cy="28" r="2" fill="#10B981" />
          </g>
        ) : null}
      </g>
    </svg>
  );
}

export const AVATAR_SWATCH_COLORS = {
  skins: Object.fromEntries(
    Object.entries(SKIN_PALETTE).map(([k, v]) => [k, v.face]),
  ) as Record<AvatarConfig["skin"], string>,
  hairColors: Object.fromEntries(
    Object.entries(HAIR_COLOR_PALETTE).map(([k, v]) => [k, v.main]),
  ) as Record<AvatarConfig["hairColor"], string>,
  outfits: Object.fromEntries(
    Object.entries(OUTFIT_PALETTE).map(([k, v]) => [k, v.main]),
  ) as Record<AvatarConfig["outfit"], string>,
  backdrops: BACKDROP_PALETTE,
} as const;
