import {
  ArrowDownLeft,
  ArrowUpRight,
  Minus,
  PiggyBank,
  Scale,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { formatMoney } from "../../utils/formatters";
import ErrorState from "../common/ErrorState";

function DeltaBadge({ pct, invertPolarity = false }) {
  if (pct === null || pct === undefined || Number.isNaN(Number(pct))) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
        <Minus className="h-3 w-3" aria-hidden="true" />
        No prior baseline
      </span>
    );
  }

  const numeric = Number(pct);
  const isUp = numeric > 0;
  const isDown = numeric < 0;
  const isPositiveOutcome = invertPolarity ? isDown : isUp;
  const isNegativeOutcome = invertPolarity ? isUp : isDown;

  let toneClass = "bg-slate-100 text-slate-700";
  if (isPositiveOutcome) toneClass = "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70";
  if (isNegativeOutcome) toneClass = "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70";

  const Icon = isUp ? TrendingUp : isDown ? TrendingDown : Minus;
  const signed = `${isUp ? "+" : ""}${numeric.toFixed(1)}%`;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${toneClass}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{signed} vs prev period</span>
    </span>
  );
}

function KpiSkeletonGrid() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading financial summary cards"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 rounded-md animate-shimmer" />
            <div className="h-9 w-9 rounded-xl animate-shimmer" />
          </div>
          <div className="h-7 w-36 rounded-lg animate-shimmer" />
          <div className="h-5 w-28 rounded-full animate-shimmer" />
        </div>
      ))}
    </div>
  );
}

export default function SummaryKpiGrid({
  summary = null,
  loading = false,
  error = "",
  onRetry = null,
}) {
  if (loading) {
    return <KpiSkeletonGrid />;
  }

  if (error) {
    return (
      <ErrorState
        title="Unable to load summary metrics"
        message={error}
        onRetry={onRetry}
      />
    );
  }

  const currency = summary?.currency || "INR";
  const income = summary?.income ?? "0.00";
  const expenses = summary?.expenses ?? "0.00";
  const netSavings = summary?.net_savings ?? "0.00";
  const netMinor = Number(summary?.net_savings_minor ?? 0);
  const savingsRate = summary?.savings_rate;
  const txCount = Number(summary?.transaction_count ?? 0);
  const comparison = summary?.comparison || {};

  const isDeficit = netMinor < 0;
  const netLabel = isDeficit ? "Deficit" : netMinor > 0 ? "Surplus" : "Balanced";

  const cards = [
    {
      id: "income",
      label: "Total Income",
      value: formatMoney(income, currency),
      prefixLabel: "+",
      icon: ArrowUpRight,
      iconWrap: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70",
      valueTone: "text-slate-900",
      accentBar: "from-emerald-500 to-teal-400",
      footer: <DeltaBadge pct={comparison.income_change_pct} />,
    },
    {
      id: "expenses",
      label: "Total Expenses",
      value: formatMoney(expenses, currency),
      prefixLabel: "-",
      icon: ArrowDownLeft,
      iconWrap: "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70",
      valueTone: "text-slate-900",
      accentBar: "from-rose-500 to-orange-400",
      footer: (
        <DeltaBadge pct={comparison.expenses_change_pct} invertPolarity />
      ),
    },
    {
      id: "net_savings",
      label: "Net Savings",
      value: formatMoney(netSavings, currency),
      prefixLabel: netLabel,
      icon: Scale,
      iconWrap: isDeficit
        ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70"
        : "bg-brand-50 text-brand-700 ring-1 ring-brand-200/70",
      valueTone: isDeficit ? "text-rose-700" : "text-slate-900",
      accentBar: isDeficit
        ? "from-rose-500 to-amber-500"
        : "from-brand-600 to-indigo-500",
      footer: (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
            isDeficit
              ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70"
              : "bg-brand-50 text-brand-700 ring-1 ring-brand-200/70"
          }`}
        >
          {netLabel} · {txCount} {txCount === 1 ? "transaction" : "transactions"}
        </span>
      ),
    },
    {
      id: "savings_rate",
      label: "Savings Rate",
      value:
        savingsRate === null || savingsRate === undefined
          ? "N/A"
          : `${Number(savingsRate).toFixed(2)}%`,
      prefixLabel:
        savingsRate === null || savingsRate === undefined ? "No income" : "Rate",
      icon: PiggyBank,
      iconWrap: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/70",
      valueTone: "text-slate-900",
      accentBar: "from-amber-500 to-yellow-400",
      footer: (
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
          {savingsRate === null || savingsRate === undefined
            ? "Add income to calculate rate"
            : Number(savingsRate) >= 20
              ? "Healthy savings ratio"
              : Number(savingsRate) >= 0
                ? "Room to grow savings"
                : "Spending exceeds income"}
        </span>
      ),
    },
  ];

  return (
    <section
      aria-label="Financial summary metrics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map((card, index) => {
        const Icon = card.icon;
        return (
          <article
            key={card.id}
            style={{ animationDelay: `${index * 45}ms` }}
            className="animate-fade-slide-up group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div
              className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.accentBar}`}
              aria-hidden="true"
            />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {card.label}
                </p>
                <p
                  className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${card.valueTone}`}
                >
                  {card.value}
                </p>
              </div>
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${card.iconWrap}`}
                aria-hidden="true"
              >
                <Icon className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2">
              {card.footer}
            </div>
          </article>
        );
      })}
    </section>
  );
}
