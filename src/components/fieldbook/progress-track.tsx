import { cn } from "@/lib/utils";

export type ProgressTrackTone = "teal" | "emerald" | "cobalt" | "gold" | "violet";

export interface ProgressTrackProps {
  value: number;
  max?: number;
  tone?: ProgressTrackTone;
  surface?: "fieldbook" | "ops";
  size?: "sm" | "md";
  label?: string;
  valueLabel?: string;
  showPercent?: boolean;
  className?: string;
}

const FILL_CLASSES: Record<ProgressTrackTone, string> = {
  teal: "bg-[var(--brand-teal)]",
  emerald: "bg-[var(--quest-emerald)]",
  cobalt: "bg-[var(--quest-cobalt)]",
  gold: "bg-[var(--quest-gold)]",
  violet: "bg-[var(--ops-violet)]",
};

export function ProgressTrack({
  value,
  max = 100,
  tone = "teal",
  surface = "fieldbook",
  size = "md",
  label,
  valueLabel,
  showPercent = false,
  className,
}: ProgressTrackProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.max(0, Math.min(value, safeMax));
  const percent = Math.round((clamped / safeMax) * 100);

  return (
    <div className={cn("w-full space-y-1.5", className)}>
      {label || valueLabel || showPercent ? (
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-bold">
          {label ? <span className="text-[var(--ink-primary)]">{label}</span> : <span />}
          <span className="cj-tabular text-[var(--ink-secondary)]">
            {valueLabel ?? (showPercent ? `${percent}%` : null)}
          </span>
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-label={label}
        className={cn(
          "w-full overflow-hidden rounded-full",
          surface === "ops"
            ? "border border-[var(--border-subtle-ops)] bg-[var(--surface-recessed-ops)]"
            : "border-2 border-[var(--border-subtle)] bg-[var(--surface-recessed)]",
          size === "sm" ? "h-2.5" : "h-3.5",
        )}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none",
            FILL_CLASSES[tone],
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
