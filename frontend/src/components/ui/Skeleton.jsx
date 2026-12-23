export function Skeleton({ className = "h-4 w-full" }) {
  return <div className={`cf-skeleton ${className}`} aria-hidden="true" />;
}

export function CardSkeleton({ lines = 3, className = "" }) {
  return (
    <div className={`cf-card p-6 space-y-3 ${className}`} aria-hidden="true">
      <Skeleton className="h-3.5 w-28" />
      <Skeleton className="h-8 w-20" />
      {Array.from({ length: Math.max(0, lines - 2) }).map((_, i) => (
        <Skeleton key={i} className="h-3.5 w-3/4" />
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 4, cols = 4 }) {
  return (
    <div className="cf-card overflow-hidden" aria-hidden="true">
      <div className="px-6 py-4 border-b border-[var(--border-color)] flex justify-between">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="p-6 space-y-4">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }).map((__, c) => (
              <Skeleton key={c} className="h-4 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PageLoader({ label = "Loading KIET CampusFlow…" }) {
  return (
    <div
      className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-4"
      role="status"
      aria-live="polite"
    >
      <div className="w-10 h-10 rounded-xl border-2 border-[var(--border-color)] border-t-[#F36621] animate-spin" />
      <p className="text-sm font-medium text-[var(--text-secondary)]">{label}</p>
    </div>
  );
}
