import { Wallet } from "lucide-react";

export default function AuthCardLayout({ title, subtitle, children }) {
  return (
    <main className="min-h-screen bg-surface flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="flex items-center gap-2.5 mb-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-700 text-white">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              ExpenseTracker
            </p>
            <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
          </div>
        </div>
        {subtitle && (
          <p className="text-sm text-slate-600 mb-5">{subtitle}</p>
        )}
        {children}
      </div>
    </main>
  );
}
