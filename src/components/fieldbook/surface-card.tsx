import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type SurfaceCardTone =
  | "fieldbook"
  | "well"
  | "ops"
  | "opsWell"
  | "highlight"
  | "danger";

export type SurfaceCardPadding = "none" | "sm" | "md" | "lg";

export interface SurfaceCardProps extends HTMLAttributes<HTMLElement> {
  as?: "div" | "section" | "article" | "li";
  tone?: SurfaceCardTone;
  padding?: SurfaceCardPadding;
  children: ReactNode;
}

const TONE_CLASSES: Record<SurfaceCardTone, string> = {
  fieldbook: "cj-card rounded-[20px]",
  well: "cj-well rounded-[14px]",
  ops: "cj-card-ops rounded-[14px]",
  opsWell: "cj-well-ops rounded-[12px]",
  highlight:
    "rounded-[16px] border-2 border-[var(--brand-teal)]/50 bg-[#EEFBF8] shadow-[0_3px_0_rgba(0,127,109,0.22)]",
  danger:
    "rounded-[16px] border-2 border-[var(--quest-coral)]/40 bg-[#FFF1F4] shadow-[0_3px_0_rgba(204,31,80,0.18)]",
};

const PADDING_CLASSES: Record<SurfaceCardPadding, string> = {
  none: "",
  sm: "p-3.5 sm:p-4",
  md: "p-4 sm:p-6",
  lg: "p-5 sm:p-7",
};

export function SurfaceCard({
  as: Component = "div",
  tone = "fieldbook",
  padding = "md",
  className,
  children,
  ...props
}: SurfaceCardProps) {
  return (
    <Component
      className={cn(TONE_CLASSES[tone], PADDING_CLASSES[padding], className)}
      {...props}
    >
      {children}
    </Component>
  );
}
