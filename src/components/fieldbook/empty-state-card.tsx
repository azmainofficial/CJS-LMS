import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SurfaceCard } from "./surface-card";

export interface EmptyStateCardProps {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  surface?: "fieldbook" | "ops";
  className?: string;
}

export function EmptyStateCard({
  icon,
  title,
  description,
  action,
  surface = "fieldbook",
  className,
}: EmptyStateCardProps) {
  return (
    <SurfaceCard
      as="section"
      tone={surface === "ops" ? "ops" : "fieldbook"}
      padding="lg"
      className={cn("flex flex-col items-center text-center", className)}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-14 items-center justify-center rounded-2xl",
          surface === "ops"
            ? "border border-[var(--border-subtle-ops)] bg-[var(--surface-recessed-ops)] text-[var(--brand-teal)]"
            : "border-2 border-[var(--border-subtle)] bg-[var(--surface-recessed)] text-[var(--brand-teal)]",
        )}
      >
        {icon}
      </span>
      <h2 className="font-display mt-4 text-lg font-bold tracking-tight text-[var(--ink-primary)] text-balance sm:text-xl">
        {title}
      </h2>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm leading-relaxed font-medium text-[var(--ink-secondary)]">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </SurfaceCard>
  );
}
