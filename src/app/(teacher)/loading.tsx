import { getTranslations } from "next-intl/server";

export default async function TeacherGroupLoading() {
  const t = await getTranslations("ErrorBoundary");

  return (
    <div
      role="status"
      aria-live="polite"
      className="cj-canvas-ops flex min-h-screen flex-1"
    >
      <span className="sr-only">{t("loadingLabel")}</span>

      {/* Desktop 272px sidebar placeholder matching TeacherSidebarShell */}
      <aside
        aria-hidden
        className="hidden w-[272px] shrink-0 flex-col border-r border-[var(--border-subtle-ops)] bg-[var(--surface-elevated)] p-4 lg:flex"
      >
        <div className="h-10 w-36 animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
        <div className="mt-6 space-y-2.5">
          <div className="h-10 w-full animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
          <div className="h-10 w-full animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
          <div className="h-10 w-4/5 animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
        </div>
        <div className="mt-8 space-y-2">
          <div className="h-3.5 w-24 animate-pulse rounded bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
          <div className="h-9 w-full animate-pulse rounded-lg bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
          <div className="h-9 w-full animate-pulse rounded-lg bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
        </div>
      </aside>

      {/* Main teacher workspace placeholder */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle-ops)] bg-[var(--surface-elevated)] px-4 sm:px-6">
          <div className="h-6 w-44 animate-pulse rounded-lg bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
          <div className="h-9 w-28 animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
        </div>

        <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="cj-card-ops rounded-2xl p-4">
                <div className="h-3.5 w-24 animate-pulse rounded bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
                <div className="mt-3 h-7 w-16 animate-pulse rounded-lg bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
              </div>
            ))}
          </div>

          <div className="cj-card-ops space-y-3 rounded-2xl p-5">
            <div className="h-5 w-48 animate-pulse rounded-lg bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
            <div className="h-14 w-full animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
            <div className="h-14 w-full animate-pulse rounded-xl bg-[var(--surface-recessed-ops)] motion-reduce:animate-none" />
          </div>
        </div>
      </div>
    </div>
  );
}
