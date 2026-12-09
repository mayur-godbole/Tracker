import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  CheckCircle2,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Button,
  CategoryIcon,
  EmptyState,
  ErrorState,
  Loader,
} from "../components/common";
import { ConfirmDialog } from "../components/data";
import BudgetForm from "../components/forms/BudgetForm";
import {
  createBudget,
  deleteBudget,
  listBudgets,
  updateBudget,
} from "../services/budgetService";
import { listCategories } from "../services/categoryService";
import { formatMoney } from "../utils/formatters";

function currentMonthIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function StatusBadge({ budget }) {
  if (budget.is_over_budget) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        Over Budget
      </span>
    );
  }
  if (budget.status === "warning") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        Near Limit
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
      On Track
    </span>
  );
}

export default function BudgetsPage() {
  const [monthFilter, setMonthFilter] = useState(currentMonthIso);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let active = true;
    listCategories({ type: "expense", includeArchived: false })
      .then((cats) => {
        if (active) setCategories(cats);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    listBudgets(
      {
        month: monthFilter || undefined,
        is_archived: includeArchived ? "all" : "false",
      },
      { signal: controller.signal }
    )
      .then((items) => {
        setBudgets(items);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Failed to load budgets.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [monthFilter, includeArchived, refreshKey]);

  const reload = () => {
    setLoading(true);
    setError("");
    setRefreshKey((k) => k + 1);
  };

  const handleSave = async (payload) => {
    if (editingBudget) {
      await updateBudget(editingBudget.id, payload);
      setFeedback("Budget updated.");
    } else {
      await createBudget(payload);
      setFeedback("Budget created.");
    }
    reload();
  };

  const handleArchiveToggle = async (budget) => {
    setError("");
    try {
      await updateBudget(budget.id, { is_archived: !budget.is_archived });
      setFeedback(
        budget.is_archived ? "Budget restored." : "Budget archived."
      );
      reload();
    } catch (err) {
      setError(err?.message || "Unable to update budget archive state.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteBudget(deleteTarget.id);
      setDeleteTarget(null);
      setFeedback("Budget deleted.");
      reload();
    } catch (err) {
      setDeleteError(err?.message || "Unable to delete budget.");
    } finally {
      setDeleting(false);
    }
  };

  const totals = useMemo(() => {
    const activeBudgets = budgets.filter((b) => !b.is_archived);
    const currency = activeBudgets[0]?.currency || budgets[0]?.currency || "INR";
    const budgetedMinor = activeBudgets.reduce(
      (sum, b) => sum + Number(b.amount_minor || 0),
      0
    );
    const spentMinor = activeBudgets.reduce(
      (sum, b) => sum + Number(b.spent_minor || 0),
      0
    );
    return {
      currency,
      count: activeBudgets.length,
      budgeted: (budgetedMinor / 100).toFixed(2),
      spent: (spentMinor / 100).toFixed(2),
      remaining: ((budgetedMinor - spentMinor) / 100).toFixed(2),
    };
  }, [budgets]);

  const formKey = `${formOpen}-${editingBudget?.id ?? "new"}`;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Monthly Budgets</h1>
            <p className="mt-1 text-sm text-slate-600">
              Set monthly spending caps and monitor 80%/100% threshold alerts.
            </p>
          </div>

          <Button
            onClick={() => {
              setEditingBudget(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Budget
          </Button>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="budgets-month-filter"
              className="text-xs font-medium text-slate-700"
            >
              Month
            </label>
            <input
              id="budgets-month-filter"
              type="month"
              value={monthFilter}
              onChange={(e) => {
                setLoading(true);
                setMonthFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none"
            />
            {monthFilter && (
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setMonthFilter("");
                }}
                className="text-xs font-medium text-brand-700 hover:underline cursor-pointer"
              >
                All months
              </button>
            )}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer ml-auto">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => {
                setLoading(true);
                setIncludeArchived(e.target.checked);
              }}
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            Show archived
          </label>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
        >
          {feedback}
        </div>
      )}

      {!loading && !error && budgets.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Active Budgets
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {totals.count} · {formatMoney(totals.budgeted, totals.currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tracked Spend
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {formatMoney(totals.spent, totals.currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Net Remaining
            </p>
            <p
              className={`mt-1 text-xl font-bold tabular-nums ${
                Number(totals.remaining) < 0 ? "text-rose-700" : "text-emerald-700"
              }`}
            >
              {formatMoney(totals.remaining, totals.currency)}
            </p>
          </div>
        </div>
      )}

      {loading && <Loader label="Loading budgets..." />}

      {!loading && error && (
        <ErrorState
          title="Unable to load budgets"
          message={error}
          onRetry={reload}
        />
      )}

      {!loading && !error && budgets.length === 0 && (
        <EmptyState
          icon={PiggyBank}
          title="No budgets found"
          description={
            monthFilter
              ? `Create an overall or category spending cap for ${monthFilter} to track progress and receive threshold alerts.`
              : "Create your first monthly budget to track spending limits."
          }
          action={
            <Button
              onClick={() => {
                setEditingBudget(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create first budget
            </Button>
          }
        />
      )}

      {!loading && !error && budgets.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {budgets.map((budget) => {
            const barWidth = Math.min(Number(budget.utilisation || 0), 100);
            const barColor = budget.is_over_budget
              ? "bg-rose-500"
              : budget.status === "warning"
                ? "bg-amber-500"
                : "bg-emerald-500";

            return (
              <article
                key={budget.id}
                className={`rounded-2xl border bg-white p-5 shadow-xs flex flex-col justify-between gap-4 ${
                  budget.is_over_budget
                    ? "border-rose-200 ring-1 ring-rose-100"
                    : "border-slate-200/80"
                } ${budget.is_archived ? "opacity-70" : ""}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                        style={{
                          backgroundColor:
                            budget.category?.color || "#2563EB",
                        }}
                        aria-hidden="true"
                      >
                        <CategoryIcon
                          name={budget.category?.icon || "piggy-bank"}
                          className="h-4 w-4"
                        />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-semibold text-slate-900">
                          {budget.name}
                        </h2>
                        <p className="text-xs text-slate-500">
                          {budget.category?.name || "Overall Monthly"} ·{" "}
                          {budget.month}
                        </p>
                      </div>
                    </div>
                    <StatusBadge budget={budget} />
                  </div>

                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">
                        Spent{" "}
                        <strong className="text-slate-900 tabular-nums">
                          {formatMoney(budget.spent, budget.currency)}
                        </strong>{" "}
                        of{" "}
                        <strong className="text-slate-900 tabular-nums">
                          {formatMoney(budget.amount, budget.currency)}
                        </strong>
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          budget.is_over_budget
                            ? "text-rose-700"
                            : "text-slate-800"
                        }`}
                      >
                        {Number(budget.utilisation).toFixed(1)}%
                      </span>
                    </div>

                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                      role="progressbar"
                      aria-valuenow={Math.round(Number(budget.utilisation || 0))}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${budget.name} utilisation`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-500">
                        Alerts:{" "}
                        {(budget.alert_thresholds || []).map((t) => `${t}%`).join(", ")}
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          Number(budget.remaining_minor) < 0
                            ? "text-rose-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {Number(budget.remaining_minor) < 0
                          ? `Over by ${formatMoney(
                              Math.abs(Number(budget.remaining)),
                              budget.currency
                            )}`
                          : `${formatMoney(
                              budget.remaining,
                              budget.currency
                            )} left`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBudget(budget);
                      setFormOpen(true);
                    }}
                    aria-label={`Edit ${budget.name}`}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleArchiveToggle(budget)}
                    aria-label={
                      budget.is_archived
                        ? `Restore ${budget.name}`
                        : `Archive ${budget.name}`
                    }
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {budget.is_archived ? (
                      <>
                        <ArchiveRestore
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        Restore
                      </>
                    ) : (
                      <>
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        Archive
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError("");
                      setDeleteTarget(budget);
                    }}
                    aria-label={`Delete ${budget.name}`}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <BudgetForm
        key={formKey}
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSave}
        initialBudget={editingBudget}
        categories={categories}
        defaultMonth={monthFilter || currentMonthIso()}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        error={deleteError}
        title="Delete budget"
        message={
          deleteTarget
            ? `Are you sure you want to permanently delete "${deleteTarget.name}" (${deleteTarget.month})? Existing transactions will not be deleted.`
            : ""
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
