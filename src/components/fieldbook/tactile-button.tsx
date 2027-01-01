import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type TactileButtonVariant =
  | "teal"
  | "emerald"
  | "cobalt"
  | "coral"
  | "gold"
  | "violet"
  | "surface"
  | "opsPrimary"
  | "opsSecondary"
  | "opsDanger";

export type TactileButtonSize = "sm" | "md" | "lg" | "icon";

const VARIANT_CLASSES: Record<TactileButtonVariant, string> = {
  teal: "cj-btn-tactile cj-btn-teal",
  emerald: "cj-btn-tactile cj-btn-emerald",
  cobalt: "cj-btn-tactile cj-btn-cobalt",
  coral: "cj-btn-tactile cj-btn-coral",
  gold: "cj-btn-tactile cj-btn-gold",
  violet: "cj-btn-tactile cj-btn-violet",
  surface: "cj-btn-tactile cj-btn-surface",
  opsPrimary:
    "cj-focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--brand-teal-lip)] bg-[var(--brand-teal)] font-bold text-white shadow-xs transition-colors hover:bg-[var(--brand-teal-hover)] disabled:cursor-not-allowed disabled:opacity-55",
  opsSecondary:
    "cj-focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle-ops)] bg-white font-bold text-[var(--ink-primary)] shadow-xs transition-colors hover:border-[var(--brand-teal)]/50 hover:bg-[var(--bg-canvas-ops)] disabled:cursor-not-allowed disabled:opacity-55",
  opsDanger:
    "cj-focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--quest-coral-lip)] bg-[var(--quest-coral)] font-bold text-white shadow-xs transition-colors hover:bg-[var(--quest-coral-hover)] disabled:cursor-not-allowed disabled:opacity-55",
};

const SIZE_CLASSES: Record<TactileButtonSize, string> = {
  sm: "min-h-11 rounded-[12px] px-3.5 py-2 text-xs sm:text-sm",
  md: "min-h-11 rounded-[14px] px-5 py-2.5 text-sm",
  lg: "min-h-12 rounded-[14px] px-6 py-3 text-sm sm:text-base",
  icon: "min-h-11 min-w-11 rounded-[12px] p-2",
};

export function tactileButtonClasses({
  variant = "teal",
  size = "md",
  fullWidth = false,
  className,
}: {
  variant?: TactileButtonVariant;
  size?: TactileButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}): string {
  return cn(
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    fullWidth && "w-full",
    className,
  );
}

export interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TactileButtonVariant;
  size?: TactileButtonSize;
  fullWidth?: boolean;
}

export function TactileButton({
  variant = "teal",
  size = "md",
  fullWidth = false,
  type = "button",
  className,
  ...props
}: TactileButtonProps) {
  return (
    <button
      type={type}
      className={tactileButtonClasses({ variant, size, fullWidth, className })}
      {...props}
    />
  );
}
