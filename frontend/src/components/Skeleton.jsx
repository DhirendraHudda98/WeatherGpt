export function Skeleton({ className = "" }) {
  return (
    <div className={`bg-slate-700/50 animate-pulse rounded-xl ${className}`} />
  );
}

export function CardSkeleton() {
  return (
    <div className="card">
      <Skeleton className="h-6 w-1/3 mb-4" />
      <Skeleton className="h-12 w-1/2 mb-3" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    </div>
  );
}

export function ErrorBox({ message }) {
  return (
    <div className="card border-red-700 bg-red-900/20 text-red-300 flex items-start gap-3">
      <span className="text-2xl">⚠️</span>
      <div>
        <p className="font-semibold text-red-200">Something went wrong</p>
        <p className="text-sm mt-1">{message}</p>
      </div>
    </div>
  );
}
