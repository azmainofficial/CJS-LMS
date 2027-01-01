import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StatusBadgeTone =
  | "teal"
  | "emerald"
  | "cobalt"
  | "gold"
  | "coral"
  | "violet"
  | "neutral";

export interface StatusBadgeProps {
  tone?: StatusBadgeTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<StatusBadgeTone, string> = {
  teal: "border-[var(--brand-teal)]/35 bg-[#E6F7F4] text-[#005C4E]",
  emerald: "border-[var(--quest-emerald)]/35 bg-[#E7F8EE] text-[#0A5C34]",
  cobalt: "border-[var(--quest-cobalt)]/35 bg-[#EAF2FF] text-[#11469E]",
  gold: "border-[#D99B00]/45 bg-[#FFF5D6] text-[var(--quest-gold-ink)]",
  coral: "border-[var(--quest-coral)]/35 bg-[#FDECEF] text-[#9E143B]",
  violet: "border-[var(--ops-violet)]/35 bg-[#F3EEFF] text-[#531CA8]",
  neutral: "border-[var(--border-strong)]/60 bg-[var(--surface-recessed)] text-[#334155]",
};

export function StatusBadge({
  tone = "neutral",
  icon,
  children,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "cj-tabular inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs leading-snug font-extrabold",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {icon ? (
        <span aria-hidden className="inline-flex shrink-0 items-center">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </span>
  );
}
