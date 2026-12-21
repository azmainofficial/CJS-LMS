export default function GlobalLoading() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-10">
      <div className="h-12 w-48 animate-pulse rounded-2xl bg-muted" />
      <div className="h-40 w-full animate-pulse rounded-3xl bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-32 animate-pulse rounded-3xl bg-muted" />
        <div className="h-32 animate-pulse rounded-3xl bg-muted" />
      </div>
    </div>
  );
}
