export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6" aria-busy="true" aria-live="polite">
      <div className="h-8 w-64 animate-pulse rounded bg-line" />
      <div className="mt-3 h-4 w-40 animate-pulse rounded bg-line/70" />
      <div className="mt-10 space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-line/50" />
        ))}
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
