import { BarChart3, Table2 } from "lucide-react";
import { useId, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDateDisplay, formatMoney } from "../../utils/formatters";
import EmptyState from "../common/EmptyState";
import ErrorState from "../common/ErrorState";
import Loader from "../common/Loader";

function formatBucketLabel(label, bucket) {
  if (!label) return "";
  if (bucket === "daily") {
    return formatDateDisplay(label);
  }
  const parts = String(label).split("-");
  if (parts.length === 2) {
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString("en-IN", {
        month: "short",
        year: "numeric",
      });
    }
  }
  return label;
}

function TrendsTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const netValue = row.incomeNum - row.expensesNum;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-xs text-xs">
      <p className="font-semibold text-slate-900 mb-1.5">{row.displayLabel}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
            <span
              className="h-2 w-2 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            Income
          </span>
          <span className="font-semibold tabular-nums text-slate-900">
            {formatMoney(row.income, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-rose-700 font-medium">
            <span
              className="h-2 w-2 rounded-full bg-rose-500"
              aria-hidden="true"
            />
            Expenses
          </span>
          <span className="font-semibold tabular-nums text-slate-900">
            {formatMoney(row.expenses, currency)}
          </span>
        </div>
        <div className="border-t border-slate-100 pt-1 mt-1 flex items-center justify-between gap-4">
          <span className="text-slate-600 font-medium">Net</span>
          <span
            className={`font-semibold tabular-nums ${
              netValue < 0 ? "text-rose-700" : "text-slate-900"
            }`}
          >
            {formatMoney(netValue, currency)}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function IncomeExpenseChart({
  items = [],
  currency = "INR",
  bucket = "monthly",
  loading = false,
  error = "",
  onRetry = null,
}) {
  const headingId = useId();
  const [viewMode, setViewMode] = useState("chart");

  const chartData = useMemo(
    () =>
      (items || []).map((item) => {
        const incomeNum = Number(item.income ?? 0);
        const expensesNum = Number(item.expenses ?? 0);
        return {
          ...item,
          displayLabel: formatBucketLabel(item.label, bucket),
          incomeNum: Number.isFinite(incomeNum) ? incomeNum : 0,
          expensesNum: Number.isFinite(expensesNum) ? expensesNum : 0,
        };
      }),
    [items, bucket]
  );

  return (
    <section
      aria-labelledby={headingId}
      className="animate-fade-slide-up rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 id={headingId} className="text-base font-semibold text-slate-900">
            Income vs Expenses Trend
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bucket === "daily" ? "Daily" : "Monthly"} cashflow comparison in{" "}
            {currency}
          </p>
        </div>

        {chartData.length > 0 && !loading && !error && (
          <div
            role="group"
            aria-label="Income vs expenses view mode"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode("chart")}
              aria-pressed={viewMode === "chart"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "chart"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Chart
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-pressed={viewMode === "table"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "table"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              Table
            </button>
          </div>
        )}
      </div>

      {loading && <Loader label="Loading trend chart..." />}

      {!loading && error && (
        <ErrorState
          title="Unable to load trend chart"
          message={error}
          onRetry={onRetry}
        />
      )}

      {!loading && !error && chartData.length === 0 && (
        <EmptyState
          icon={BarChart3}
          title="No trend data for this period"
          description="Record income or expense transactions in this date range to see your cashflow bars."
        />
      )}

      {!loading && !error && chartData.length > 0 && viewMode === "chart" && (
        <div
          className="h-72 w-full min-w-0"
          role="img"
          aria-label={`Bar chart comparing ${bucket} income and expenses across ${chartData.length} periods`}
        >
          <ResponsiveContainer width="100%" height="100%" minWidth={240}>
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
              />
              <XAxis
                dataKey="displayLabel"
                tick={{ fontSize: 12, fill: "#475569" }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: "#475569" }}
                axisLine={false}
                tickLine={false}
                width={64}
                tickFormatter={(val) =>
                  Number(val) >= 1000
                    ? `${(Number(val) / 1000).toFixed(0)}k`
                    : String(val)
                }
              />
              <Tooltip
                cursor={{ fill: "#f1f5f9" }}
                content={<TrendsTooltip currency={currency} />}
              />
              <Legend
                wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
              />
              <Bar
                dataKey="incomeNum"
                name="Income"
                fill="#10b981"
                radius={[6, 6, 0, 0]}
                maxBarSize={38}
              />
              <Bar
                dataKey="expensesNum"
                name="Expenses"
                fill="#f43f5e"
                radius={[6, 6, 0, 0]}
                maxBarSize={38}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {!loading && !error && chartData.length > 0 && (
        <div
          className={
            viewMode === "table"
              ? "overflow-x-auto"
              : "sr-only"
          }
        >
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <caption className="sr-only">
              {bucket === "daily" ? "Daily" : "Monthly"} income and expenses
              breakdown
            </caption>
            <thead>
              <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th scope="col" className="py-2 pr-4">
                  Period
                </th>
                <th scope="col" className="py-2 px-4 text-right">
                  Income
                </th>
                <th scope="col" className="py-2 pl-4 text-right">
                  Expenses
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {chartData.map((row) => (
                <tr key={row.label}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">
                    {row.displayLabel}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-emerald-700 font-medium">
                    +{formatMoney(row.income, currency)}
                  </td>
                  <td className="py-2.5 pl-4 text-right tabular-nums text-rose-700 font-medium">
                    -{formatMoney(row.expenses, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
