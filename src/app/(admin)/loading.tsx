import { getTranslations } from "next-intl/server";

export default async function AdminGroupLoading() {
  const t = await getTranslations("ErrorBoundary");

  return (
    <div
      role="status"
      aria-live="polite"
      className="cj-canvas-ops flex min-h-screen flex-1"
    >
      <span className="sr-only">{t("loadingLabel")}</span>

      {/* Desktop 272px sidebar placeholder matching AdminSidebarShell */}
      <aside
        aria-hidden
        className="hidden w-[272px] shrink-0 flex-col border-r border-[var(--border-subtle-ops)] bg-[var(--surface-elevated)] lg:flex"
      >
        <div className="h-1 w-full bg-[var(--ops-violet)]" />
        <div className="p-4">
          <div className="h-10 w-36 animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
          <div className="mt-6 space-y-2.5">
            <div className="h-10 w-full animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
            <div className="h-10 w-full animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
            <div className="h-10 w-full animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
            <div className="h-10 w-4/5 animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
          </div>
        </div>
      </aside>

      {/* Main admin console placeholder */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle-ops)] bg-[var(--surface-elevated)] px-4 sm:px-6">
          <div className="h-6 w-48 animate-pulse rounded-lg bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
          <div className="h-9 w-28 animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
        </div>

        <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="cj-card-ops rounded-2xl p-4">
                <div className="h-3.5 w-20 animate-pulse rounded bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
                <div className="mt-3 h-7 w-14 animate-pulse rounded-lg bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="cj-card-ops h-48 rounded-2xl p-5">
              <div className="h-5 w-40 animate-pulse rounded-lg bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
              <div className="mt-4 h-12 w-full animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
              <div className="mt-3 h-12 w-full animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
            </div>
            <div className="cj-card-ops h-48 rounded-2xl p-5">
              <div className="h-5 w-44 animate-pulse rounded-lg bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
              <div className="mt-4 h-12 w-full animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
              <div className="mt-3 h-12 w-full animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
