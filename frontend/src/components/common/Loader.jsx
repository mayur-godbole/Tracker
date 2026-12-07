export default function Loader({ label = "Loading...", className = "" }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 py-10 text-slate-600 ${className}`}
    >
      <span
        className="h-8 w-8 animate-spin rounded-full border-3 border-brand-600 border-t-transparent"
        aria-hidden="true"
      />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}
