import { ShieldCheck, Sparkles, TrendingUp, Wallet } from "lucide-react";

const HIGHLIGHTS = [
  {
    icon: TrendingUp,
    title: "Exact minor-unit ledger",
    desc: "Every income and expense is stored with zero floating-point drift.",
  },
  {
    icon: ShieldCheck,
    title: "Strict per-user isolation",
    desc: "Your financial categories, budgets, and goals stay private to your account.",
  },
  {
    icon: Sparkles,
    title: "Clear budgets & reports",
    desc: "Track monthly spending limits, savings milestones, and CSV/PDF exports.",
  },
];

export default function AuthCardLayout({ title, subtitle, children }) {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-100 via-brand-50/40 to-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="animate-fade-slide-up w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-white shadow-xl shadow-slate-900/5 border border-slate-200/80">
        <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-gradient-to-br from-slate-950 via-brand-900 to-slate-900 text-white p-8 relative overflow-hidden">
          <div
            className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-brand-500/20 blur-2xl pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute -left-10 -bottom-12 h-44 w-44 rounded-full bg-emerald-500/15 blur-2xl pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative space-y-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
                <Wallet className="h-5 w-5 text-brand-100" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold tracking-tight">
                ExpenseTracker
              </span>
            </div>

            <div>
              <h2 className="text-2xl font-semibold leading-snug text-white">
                Calm clarity over every rupee you earn and spend.
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Built for accurate daily tracking, smart category budgets, and
                real-time progress.
              </p>
            </div>

            <div className="space-y-4 pt-2">
              {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, desc }) => (
                <div key={itemTitle} className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-brand-100">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-white">
                      {itemTitle}
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Minimal decorative cash-flow sparkline SVG */}
          <div className="relative mt-8 rounded-2xl bg-white/5 ring-1 ring-white/10 p-4">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
              <span>Monthly Cash Flow</span>
              <span className="text-emerald-300 font-medium">+24.8% saved</span>
            </div>
            <svg
              viewBox="0 0 240 48"
              className="w-full h-12"
              aria-hidden="true"
              fill="none"
            >
              <path
                d="M4 38 C36 34, 52 22, 82 25 C112 28, 134 12, 166 16 C194 20, 214 8, 236 6"
                stroke="#60A5FA"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M4 42 C42 40, 74 34, 108 36 C142 38, 174 28, 236 22"
                stroke="#34D399"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="4 4"
              />
            </svg>
          </div>
        </aside>

        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-2.5 mb-5 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-700 text-white shadow-sm">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              ExpenseTracker
            </p>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
            )}
          </div>

          {children}
        </div>
      </div>
    </main>
  );
}
