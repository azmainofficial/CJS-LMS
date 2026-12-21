import type { ReactNode } from "react";

/** Shared executive heading for admin console pages. */
export function AdminPageHeader({
  icon,
  title,
  subtitle,
}: {
  icon?: ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-start gap-3.5">
      {icon ? (
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-200/70"
        >
          {icon}
        </span>
      ) : null}
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}
