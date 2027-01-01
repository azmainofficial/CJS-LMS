export default function GlobalLoading() {
  return (
    <div className="cj-canvas flex flex-1 flex-col">
      <div className="mx-auto w-full max-w-4xl space-y-5 px-4 py-10">
        <div className="h-10 w-48 animate-pulse rounded-2xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
        <div className="cj-card h-44 w-full rounded-3xl p-6">
          <div className="h-6 w-2/3 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
          <div className="mt-3 h-4 w-full animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
          <div className="mt-2 h-4 w-3/4 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="cj-card h-32 rounded-3xl p-5">
            <div className="h-5 w-1/2 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
            <div className="mt-3 h-4 w-4/5 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
          </div>
          <div className="cj-card h-32 rounded-3xl p-5">
            <div className="h-5 w-1/2 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
            <div className="mt-3 h-4 w-4/5 animate-pulse rounded-xl bg-[var(--surface-recessed)] motion-reduce:animate-none" />
          </div>
        </div>
      </div>
    </div>
  );
}
