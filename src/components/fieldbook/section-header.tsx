import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  backLink?: {
    href: string;
    label: string;
  };
  action?: ReactNode;
  as?: "h1" | "h2" | "h3";
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  backLink,
  action,
  as: Heading = "h1",
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        {backLink ? (
          <Link
            href={backLink.href}
            className="cj-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-xl pr-2 text-sm font-bold text-[var(--brand-teal-hover)] underline-offset-4 hover:text-[var(--brand-teal-lip)] hover:underline"
          >
            <ArrowLeft aria-hidden className="size-4 shrink-0" />
            <span>{backLink.label}</span>
          </Link>
        ) : null}
        {eyebrow ? (
          <p className="text-xs font-extrabold tracking-wide text-[var(--brand-teal-hover)] uppercase">
            {eyebrow}
          </p>
        ) : null}
        <Heading
          className={cn(
            "font-display font-bold tracking-tight text-[var(--ink-primary)] text-balance",
            Heading === "h1"
              ? "text-2xl sm:text-3xl"
              : Heading === "h2"
                ? "text-lg sm:text-xl"
                : "text-base sm:text-lg",
          )}
        >
          {title}
        </Heading>
        {description ? (
          <p className="max-w-2xl text-sm leading-relaxed font-medium text-[var(--ink-secondary)]">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}
