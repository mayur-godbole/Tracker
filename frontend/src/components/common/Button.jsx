export default function Button({
  children,
  type = "button",
  variant = "primary",
  loading = false,
  disabled = false,
  className = "",
  ...props
}) {
  const variants = {
    primary:
      "bg-gradient-to-b from-brand-600 to-brand-700 text-white shadow-sm shadow-brand-700/20 hover:from-brand-700 hover:to-brand-900 hover:shadow-md focus-visible:outline-brand-700",
    secondary:
      "bg-white text-slate-700 border border-slate-200 shadow-xs hover:bg-slate-50 hover:border-slate-300 focus-visible:outline-slate-500",
    danger:
      "bg-gradient-to-b from-red-500 to-red-600 text-white shadow-sm shadow-red-600/20 hover:from-red-600 hover:to-red-700 focus-visible:outline-red-600",
    ghost:
      "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-slate-500",
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 ${variants[variant] || variants.primary} ${className}`}
      {...props}
    >
      {loading ? (
        <>
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
            aria-hidden="true"
          />
          <span>Please wait...</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
