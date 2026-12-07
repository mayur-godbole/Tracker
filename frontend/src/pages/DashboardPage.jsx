import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  PiggyBank,
  Plus,
  Sparkles,
} from "lucide-react";
import { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CategoryPieChart,
  IncomeExpenseChart,
  SummaryKpiGrid,
} from "../components/charts";
import { CategoryIcon, EmptyState, Loader } from "../components/common";
import { AuthContext } from "../context/authContextValue";
import {
  getCategoryBreakdown,
  getDashboardSummary,
  getDashboardTrends,
} from "../services/dashboardService";
import {
  formatDateDisplay,
  formatMoney,
  getMonthDateBounds,
  PAYMENT_METHOD_LABELS,
} from "../utils/formatters";

const PERIOD_PRESETS = [
  { id: "this_month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
  { id: "last_90", label: "Last 90 Days" },
  { id: "this_year", label: "This Year" },
  { id: "custom", label: "Custom" },
];

function formatIsoLocal(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function resolvePresetRange(presetId) {
  const now = new Date();
  if (presetId === "last_month") {
    return { ...getMonthDateBounds(-1), trendPeriod: "auto" };
  }
  if (presetId === "last_90") {
    const start = new Date(now);
    start.setDate(now.getDate() - 89);
    return {
      start_date: formatIsoLocal(start),
      end_date: formatIsoLocal(now),
      trendPeriod: "auto",
    };
  }
  if (presetId === "this_year") {
    return {
      start_date: `${now.getFullYear()}-01-01`,
      end_date: `${now.getFullYear()}-12-31`,
      trendPeriod: "monthly",
    };
  }
  return { ...getMonthDateBounds(0), trendPeriod: "auto" };
}

export default function DashboardPage() {
  const auth = useContext(AuthContext);
  const initialRange = useMemo(() => resolvePresetRange("this_month"), []);

  const [preset, setPreset] = useState("this_month");
  const [dateRange, setDateRange] = useState({
    start_date: initialRange.start_date,
    end_date: initialRange.end_date,
    trendPeriod: initialRange.trendPeriod,
  });
  const [customStart, setCustomStart] = useState(initialRange.start_date);
  const [customEnd, setCustomEnd] = useState(initialRange.end_date);
  const [customError, setCustomError] = useState("");

  const [breakdownType, setBreakdownType] = useState("expense");
  const [summaryRefreshKey, setSummaryRefreshKey] = useState(0);
  const [trendsRefreshKey, setTrendsRefreshKey] = useState(0);
  const [breakdownRefreshKey, setBreakdownRefreshKey] = useState(0);

  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState("");

  const [trends, setTrends] = useState({
    currency: "INR",
    period: { start_date: "", end_date: "", bucket: "monthly" },
    items: [],
  });
  const [loadingTrends, setLoadingTrends] = useState(true);
  const [trendsError, setTrendsError] = useState("");

  const [breakdown, setBreakdown] = useState({
    currency: "INR",
    type: "expense",
    total: "0.00",
    items: [],
  });
  const [loadingBreakdown, setLoadingBreakdown] = useState(true);
  const [breakdownError, setBreakdownError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getDashboardSummary(
      {
        start_date: dateRange.start_date,
        end_date: dateRange.end_date,
      },
      { signal: controller.signal }
    )
      .then((data) => {
        setSummary(data);
        setSummaryError("");
        setLoadingSummary(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setSummaryError(err?.message || "Failed to load dashboard summary.");
        setLoadingSummary(false);
      });

    return () => controller.abort();
  }, [dateRange.start_date, dateRange.end_date, summaryRefreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    getDashboardTrends(
      {
        start_date: dateRange.start_date,
        end_date: dateRange.end_date,
        period: dateRange.trendPeriod,
      },
      { signal: controller.signal }
    )
      .then((data) => {
        setTrends(data);
        setTrendsError("");
        setLoadingTrends(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setTrendsError(err?.message || "Failed to load cashflow trends.");
        setLoadingTrends(false);
      });

    return () => controller.abort();
  }, [
    dateRange.start_date,
    dateRange.end_date,
    dateRange.trendPeriod,
    trendsRefreshKey,
  ]);

  useEffect(() => {
    const controller = new AbortController();
    getCategoryBreakdown(
      {
        start_date: dateRange.start_date,
        end_date: dateRange.end_date,
        type: breakdownType,
      },
      { signal: controller.signal }
    )
      .then((data) => {
        setBreakdown(data);
        setBreakdownError("");
        setLoadingBreakdown(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setBreakdownError(
          err?.message || "Failed to load category breakdown."
        );
        setLoadingBreakdown(false);
      });

    return () => controller.abort();
  }, [
    dateRange.start_date,
    dateRange.end_date,
    breakdownType,
    breakdownRefreshKey,
  ]);

  const handlePresetChange = (nextPreset) => {
    setPreset(nextPreset);
    setCustomError("");
    if (nextPreset === "custom") {
      setCustomStart(dateRange.start_date);
      setCustomEnd(dateRange.end_date);
      return;
    }
    const nextRange = resolvePresetRange(nextPreset);
    setLoadingSummary(true);
    setLoadingTrends(true);
    setLoadingBreakdown(true);
    setSummaryError("");
    setTrendsError("");
    setBreakdownError("");
    setDateRange(nextRange);
  };

  const handleApplyCustomRange = (e) => {
    e.preventDefault();
    if (!customStart || !customEnd) {
      setCustomError("Select both start and end dates.");
      return;
    }
    if (customStart > customEnd) {
      setCustomError("Start date cannot be later than end date.");
      return;
    }
    setCustomError("");
    setLoadingSummary(true);
    setLoadingTrends(true);
    setLoadingBreakdown(true);
    setSummaryError("");
    setTrendsError("");
    setBreakdownError("");
    setDateRange({
      start_date: customStart,
      end_date: customEnd,
      trendPeriod: "auto",
    });
  };

  const handleBreakdownTypeChange = (nextType) => {
    if (nextType === breakdownType) return;
    setLoadingBreakdown(true);
    setBreakdownError("");
    setBreakdownType(nextType);
  };

  const retrySummary = () => {
    setLoadingSummary(true);
    setSummaryError("");
    setSummaryRefreshKey((k) => k + 1);
  };

  const retryTrends = () => {
    setLoadingTrends(true);
    setTrendsError("");
    setTrendsRefreshKey((k) => k + 1);
  };

  const retryBreakdown = () => {
    setLoadingBreakdown(true);
    setBreakdownError("");
    setBreakdownRefreshKey((k) => k + 1);
  };

  const currency = summary?.currency || auth?.user?.currency || "INR";
  const recentTransactions = summary?.recent_transactions || [];
  const isFirstTimeEmpty =
    !loadingSummary &&
    !summaryError &&
    summary !== null &&
    Number(summary.transaction_count ?? 0) === 0 &&
    recentTransactions.length === 0;

  return (
    <div className="space-y-6">
      {/* Header & Period Controls */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
              {auth?.user?.full_name
                ? `Welcome back, ${auth.user.full_name}`
                : "Financial Overview"}
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
              Personal Expense Dashboard
            </h1>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Showing {formatDateDisplay(dateRange.start_date)} –{" "}
                {formatDateDisplay(dateRange.end_date)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Dashboard reporting period"
              className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1"
            >
              {PERIOD_PRESETS.map((item) => {
                const active = preset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePresetChange(item.id)}
                    aria-pressed={active}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors min-h-[36px] ${
                      active
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <Link
              to="/transactions"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 min-h-[40px]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Transaction
            </Link>
          </div>
        </div>

        {preset === "custom" && (
          <form
            onSubmit={handleApplyCustomRange}
            noValidate
            className="mt-4 pt-4 border-t border-slate-100 flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 sm:max-w-xs">
              <label
                htmlFor="dashboard-custom-start"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Start date
              </label>
              <input
                id="dashboard-custom-start"
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none"
              />
            </div>
            <div className="flex-1 sm:max-w-xs">
              <label
                htmlFor="dashboard-custom-end"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                End date
              </label>
              <input
                id="dashboard-custom-end"
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors min-h-[40px]"
            >
              Apply Range
            </button>
            {customError && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {customError}
              </p>
            )}
          </form>
        )}
      </section>

      {/* KPI Cards */}
      <SummaryKpiGrid
        summary={summary}
        loading={loadingSummary}
        error={summaryError}
        onRetry={retrySummary}
      />

      {/* First-Time Onboarding Empty State */}
      {isFirstTimeEmpty ? (
        <EmptyState
          icon={Sparkles}
          title="No transactions recorded yet"
          description="Record your first income or expense transaction to unlock cashflow trend bars, category breakdowns, and savings rate tracking."
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/transactions"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 transition-colors"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add your first transaction
              </Link>
              <Link
                to="/categories"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Customize categories
              </Link>
            </div>
          }
        />
      ) : (
        <>
          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7 min-w-0">
              <IncomeExpenseChart
                items={trends?.items || []}
                currency={trends?.currency || currency}
                bucket={trends?.period?.bucket || "monthly"}
                loading={loadingTrends}
                error={trendsError}
                onRetry={retryTrends}
              />
            </div>
            <div className="xl:col-span-5 min-w-0">
              <CategoryPieChart
                items={breakdown?.items || []}
                total={breakdown?.total || "0.00"}
                currency={breakdown?.currency || currency}
                type={breakdownType}
                onTypeChange={handleBreakdownTypeChange}
                loading={loadingBreakdown}
                error={breakdownError}
                onRetry={retryBreakdown}
              />
            </div>
          </div>

          {/* Bottom Grid: Recent Transactions + Budget Summary Hook */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <section
              aria-labelledby="recent-transactions-heading"
              className="xl:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2
                    id="recent-transactions-heading"
                    className="text-base font-semibold text-slate-900"
                  >
                    Recent Transactions
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Latest 5 entries synced from your ledger
                  </p>
                </div>
                <Link
                  to="/transactions"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
                >
                  View all
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {loadingSummary && <Loader label="Loading recent activity..." />}

              {!loadingSummary && recentTransactions.length === 0 && (
                <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-600">
                  No recent transactions found.
                </p>
              )}

              {!loadingSummary && recentTransactions.length > 0 && (
                <ul className="divide-y divide-slate-100">
                  {recentTransactions.map((tx) => {
                    const isIncome = tx.type === "income";
                    const TypeIcon = isIncome ? ArrowUpRight : ArrowDownLeft;
                    return (
                      <li
                        key={tx.id}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                            style={{
                              backgroundColor:
                                tx.category?.color || "#64748B",
                            }}
                            aria-hidden="true"
                          >
                            <CategoryIcon
                              name={tx.category?.icon || "tag"}
                              className="h-4 w-4"
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {tx.title}
                            </p>
                            <p className="text-xs text-slate-500">
                              {tx.category?.name || "Category"} ·{" "}
                              {formatDateDisplay(tx.date)} ·{" "}
                              {PAYMENT_METHOD_LABELS[tx.payment_method] ||
                                tx.payment_method}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 text-sm font-semibold tabular-nums ${
                              isIncome ? "text-emerald-700" : "text-rose-700"
                            }`}
                          >
                            <TypeIcon
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {isIncome ? "+" : "-"}
                            {formatMoney(tx.amount, tx.currency || currency)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Milestone 4 Budget Summary Hook */}
            <section
              aria-labelledby="budget-hook-heading"
              className="xl:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200/70">
                      <PiggyBank className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2
                        id="budget-hook-heading"
                        className="text-base font-semibold text-slate-900"
                      >
                        Monthly Budgets
                      </h2>
                      <p className="text-xs text-slate-500">
                        Spending limits & threshold alerts
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    Milestone 4
                  </span>
                </div>

                <p className="mt-4 text-sm text-slate-600 leading-relaxed">
                  Track monthly category caps and receive automatic alerts at
                  80% and 100% utilisation once the Budgets & Notifications
                  module is enabled in Milestone 4.
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  Current spend:{" "}
                  <strong className="text-slate-900 tabular-nums">
                    {formatMoney(summary?.expenses ?? "0.00", currency)}
                  </strong>
                </span>
                <Link
                  to="/budgets"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Open Budgets
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
