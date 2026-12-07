import { PieChart as PieChartIcon } from "lucide-react";
import { useId, useMemo } from "react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { formatMoney } from "../../utils/formatters";
import CategoryIcon from "../common/CategoryIcon";
import EmptyState from "../common/EmptyState";
import ErrorState from "../common/ErrorState";
import Loader from "../common/Loader";

const FALLBACK_COLORS = [
  "#2563eb",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#64748b",
];

function BreakdownTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-xs text-xs">
      <div className="flex items-center gap-2 mb-1">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: item.fillColor }}
          aria-hidden="true"
        />
        <span className="font-semibold text-slate-900">{item.name}</span>
      </div>
      <p className="font-bold tabular-nums text-slate-900">
        {formatMoney(item.total, currency)}
      </p>
      <p className="text-slate-600 mt-0.5">
        {Number(item.percentage ?? 0).toFixed(1)}% · {item.transaction_count}{" "}
        {item.transaction_count === 1 ? "entry" : "entries"}
      </p>
    </div>
  );
}

export default function CategoryPieChart({
  items = [],
  total = "0.00",
  currency = "INR",
  type = "expense",
  onTypeChange = null,
  loading = false,
  error = "",
  onRetry = null,
}) {
  const headingId = useId();

  const chartData = useMemo(
    () =>
      (items || []).map((item, idx) => {
        const numericTotal = Number(item.total ?? 0);
        return {
          ...item,
          numericTotal: Number.isFinite(numericTotal) ? numericTotal : 0,
          fillColor:
            item.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
        };
      }),
    [items]
  );

  return (
    <section
      aria-labelledby={headingId}
      className="animate-fade-slide-up rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 id={headingId} className="text-base font-semibold text-slate-900">
            Category Breakdown
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {type === "income" ? "Income sources" : "Spending distribution"} ·{" "}
            Total {formatMoney(total, currency)}
          </p>
        </div>

        {typeof onTypeChange === "function" && (
          <div
            role="group"
            aria-label="Category breakdown type"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
          >
            {["expense", "income"].map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onTypeChange(option)}
                aria-pressed={type === option}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition-colors ${
                  type === option
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && <Loader label="Loading category breakdown..." />}

      {!loading && error && (
        <ErrorState
          title="Unable to load category breakdown"
          message={error}
          onRetry={onRetry}
        />
      )}

      {!loading && !error && chartData.length === 0 && (
        <EmptyState
          icon={PieChartIcon}
          title={`No ${type} categories in this period`}
          description={`Add ${type} transactions in this date range to view category shares.`}
        />
      )}

      {!loading && !error && chartData.length > 0 && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-center">
          <div
            className="h-64 w-full min-w-0 lg:col-span-5"
            role="img"
            aria-label={`Donut chart showing ${type} distribution across ${chartData.length} categories`}
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={200}>
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="numericTotal"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={88}
                  paddingAngle={2}
                >
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.category_id}
                      fill={entry.fillColor}
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  ))}
                </Pie>
                <Tooltip content={<BreakdownTooltip currency={currency} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul
            aria-label="Category share breakdown"
            className="lg:col-span-7 space-y-2.5 max-h-64 overflow-y-auto pr-1"
          >
            {chartData.map((item) => (
              <li
                key={item.category_id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow-xs"
                    style={{ backgroundColor: item.fillColor }}
                    aria-hidden="true"
                  >
                    <CategoryIcon name={item.icon || "tag"} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.transaction_count}{" "}
                      {item.transaction_count === 1 ? "entry" : "entries"}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold tabular-nums text-slate-900">
                    {formatMoney(item.total, currency)}
                  </p>
                  <p className="text-xs font-medium text-slate-600 tabular-nums">
                    {Number(item.percentage ?? 0).toFixed(1)}%
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
