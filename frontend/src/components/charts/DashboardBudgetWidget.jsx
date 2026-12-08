import { AlertTriangle, ArrowRight, PiggyBank } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listBudgets } from "../../services/budgetService";
import { formatMoney } from "../../utils/formatters";
import ErrorState from "../common/ErrorState";
import Loader from "../common/Loader";

export default function DashboardBudgetWidget({ month, currency = "INR" }) {
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!month) return undefined;
    const controller = new AbortController();
    listBudgets(
      { month, is_archived: "false" },
      { signal: controller.signal }
    )
      .then((items) => {
        setBudgets(items);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Failed to load monthly budgets.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [month, refreshKey]);

  const reload = () => {
    setLoading(true);
    setError("");
    setRefreshKey((k) => k + 1);
  };

  return (
    <section
      aria-labelledby="budget-widget-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200/70">
              <PiggyBank className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="budget-widget-heading"
                className="text-base font-semibold text-slate-900"
              >
                Monthly Budgets
              </h2>
              <p className="text-xs text-slate-500">
                Active limits for {month}
              </p>
            </div>
          </div>
          <Link
            to="/budgets"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
          >
            Manage
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {loading && <Loader label="Loading budgets..." />}

        {!loading && error && (
          <ErrorState
            title="Unable to load budgets"
            message={error}
            onRetry={reload}
          />
        )}

        {!loading && !error && budgets.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center">
            <p className="text-sm text-slate-600">
              No active budgets configured for {month}.
            </p>
            <Link
              to="/budgets"
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700 transition-colors"
            >
              Create a budget
            </Link>
          </div>
        )}

        {!loading && !error && budgets.length > 0 && (
          <ul className="space-y-3">
            {budgets.slice(0, 3).map((b) => {
              const barWidth = Math.min(Number(b.utilisation || 0), 100);
              const barColor = b.is_over_budget
                ? "bg-rose-500"
                : b.status === "warning"
                  ? "bg-amber-500"
                  : "bg-emerald-500";
              return (
                <li
                  key={b.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 truncate">
                      {b.name}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                        b.is_over_budget ? "text-rose-700" : "text-slate-700"
                      }`}
                    >
                      {b.is_over_budget && (
                        <AlertTriangle
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                      {Number(b.utilisation).toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-600 tabular-nums">
                    {formatMoney(b.spent, b.currency || currency)} /{" "}
                    {formatMoney(b.amount, b.currency || currency)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
