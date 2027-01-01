import { getTranslations } from "next-intl/server";

export default async function StudentGroupLoading() {
  const t = await getTranslations("ErrorBoundary");

  return (
    <div
      role="status"
      aria-live="polite"
      className="cj-canvas flex min-h-screen flex-1 flex-col"
    >
      <span className="sr-only">{t("loadingLabel")}</span>

      {/* Top navigation shell placeholder */}
      <div className="border-b-2 border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
        <div className="h-1 w-full bg-[var(--brand-teal)]" />
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4">
          <div className="h-9 w-28 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
          <div className="hidden items-center gap-2 lg:flex">
            <div className="h-9 w-24 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
            <div className="h-9 w-24 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
            <div className="h-9 w-24 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
            <div className="h-9 w-24 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-20 animate-pulse rounded-full bg-[var(--surface-recessed)] motion-reduce:animate-none" />
            <div className="size-10 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
          </div>
        </div>
      </div>

      {/* Fieldbook content skeleton */}
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 pb-24 lg:py-8 lg:pb-10">
        <div className="cj-card rounded-3xl p-5 sm:p-6">
          <div className="h-4 w-28 animate-pulse rounded-full bg-[var(--surface-recessed)] motion-reduce:animate-none" />
          <div className="mt-3 h-8 w-64 max-w-full animate-pulse rounded-2xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
          <div className="mt-4 h-3.5 w-full animate-pulse rounded-full bg-[var(--surface-recessed)] motion-reduce:animate-none" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="cj-card h-40 rounded-3xl p-5">
            <div className="h-5 w-36 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
            <div className="mt-3 h-4 w-full animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
            <div className="mt-2 h-4 w-3/4 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
          </div>
          <div className="cj-card h-40 rounded-3xl p-5">
            <div className="h-5 w-40 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
            <div className="mt-3 h-4 w-full animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
            <div className="mt-2 h-4 w-2/3 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
          </div>
        </div>
      </div>
    </div>
  );
}
