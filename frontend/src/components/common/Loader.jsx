export default function Loader({ label = "Loading...", className = "" }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4 shadow-xs ${className}`}
    >
      <div className="flex items-center gap-3 text-slate-600">
        <span
          className="h-5 w-5 animate-spin rounded-full border-2 border-brand-600 border-t-transparent"
          aria-hidden="true"
        />
        <span className="text-sm font-medium">{label}</span>
      </div>
      <div className="space-y-2.5" aria-hidden="true">
        <div className="h-4 w-2/3 rounded-lg animate-shimmer" />
        <div className="h-4 w-full rounded-lg animate-shimmer" />
        <div className="h-4 w-4/5 rounded-lg animate-shimmer" />
      </div>
    </div>
  );
}
