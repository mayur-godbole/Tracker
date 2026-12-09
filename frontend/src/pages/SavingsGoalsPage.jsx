import {
  Archive,
  ArchiveRestore,
  CalendarClock,
  CheckCircle2,
  Pencil,
  Plus,
  Target,
  Trash2,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  Loader,
} from "../components/common";
import { ConfirmDialog, Pagination } from "../components/data";
import GoalContributionModal from "../components/forms/GoalContributionModal";
import GoalForm from "../components/forms/GoalForm";
import {
  addGoalContribution,
  createGoal,
  deleteGoal,
  listGoals,
  updateGoal,
} from "../services/goalService";
import { formatDateDisplay, formatMoney } from "../utils/formatters";

const STATUS_TABS = [
  { id: "all", label: "All Goals" },
  { id: "active", label: "Active" },
  { id: "completed", label: "Completed" },
  { id: "archived", label: "Archived" },
];

function GoalStatusBadge({ goal }) {
  if (goal.status === "archived") {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
        Archived
      </span>
    );
  }
  if (goal.is_completed || goal.status === "completed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Completed
      </span>
    );
  }
  if (goal.days_remaining < 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
        Past Target Date
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-200">
      <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
      {goal.days_remaining === 0
        ? "Due today"
        : `${goal.days_remaining}d left`}
    </span>
  );
}

export default function SavingsGoalsPage() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [goals, setGoals] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    page_size: 20,
    total_items: 0,
    total_pages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [contributingGoal, setContributingGoal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    listGoals(
      {
        status: statusFilter === "all" ? undefined : statusFilter,
        page,
        page_size: 12,
      },
      { signal: controller.signal }
    )
      .then((res) => {
        setGoals(res.items);
        setPagination(res.pagination);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Failed to load savings goals.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [statusFilter, page, refreshKey]);

  const reload = () => {
    setLoading(true);
    setError("");
    setRefreshKey((k) => k + 1);
  };

  const handleSaveGoal = async (payload) => {
    if (editingGoal) {
      await updateGoal(editingGoal.id, payload);
      setFeedback("Savings goal updated.");
    } else {
      await createGoal(payload);
      setFeedback("Savings goal created.");
    }
    reload();
  };

  const handleContribute = async (goalId, payload) => {
    await addGoalContribution(goalId, payload);
    setFeedback(
      payload.type === "withdrawal"
        ? "Withdrawal recorded."
        : "Deposit added to savings goal."
    );
    reload();
  };

  const handleArchiveToggle = async (goal) => {
    setError("");
    try {
      const nextStatus =
        goal.status === "archived"
          ? goal.saved_amount_minor >= goal.target_amount_minor
            ? "completed"
            : "active"
          : "archived";
      await updateGoal(goal.id, { status: nextStatus });
      setFeedback(
        nextStatus === "archived" ? "Goal archived." : "Goal restored."
      );
      reload();
    } catch (err) {
      setError(err?.message || "Unable to update goal status.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteGoal(deleteTarget.id);
      setDeleteTarget(null);
      setFeedback("Savings goal deleted.");
      reload();
    } catch (err) {
      setDeleteError(err?.message || "Unable to delete savings goal.");
    } finally {
      setDeleting(false);
    }
  };

  const formKey = `${formOpen}-${editingGoal?.id ?? "new"}`;
  const contribKey = `${Boolean(contributingGoal)}-${contributingGoal?.id ?? "none"}`;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Savings Goals</h1>
            <p className="mt-1 text-sm text-slate-600">
              Plan target milestones, record deposits or withdrawals, and track
              days remaining.
            </p>
          </div>
          <Button
            onClick={() => {
              setEditingGoal(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Goal
          </Button>
        </div>

        <div
          role="tablist"
          aria-label="Filter goals by status"
          className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-1.5"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setLoading(true);
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-brand-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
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

      {loading && <Loader label="Loading savings goals..." />}

      {!loading && error && (
        <ErrorState
          title="Unable to load savings goals"
          message={error}
          onRetry={reload}
        />
      )}

      {!loading && !error && goals.length === 0 && (
        <EmptyState
          icon={Target}
          title="No savings goals yet"
          description="Set a target amount and deadline to start building your savings cushion."
          action={
            <Button
              onClick={() => {
                setEditingGoal(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create first goal
            </Button>
          }
        />
      )}

      {!loading && !error && goals.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {goals.map((goal) => {
              const progressPct = Math.min(Number(goal.progress || 0), 100);
              const barColor = goal.is_completed
                ? "bg-emerald-500"
                : "bg-brand-600";

              return (
                <article
                  key={goal.id}
                  className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between gap-4 ${
                    goal.status === "archived" ? "opacity-75" : ""
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-semibold text-slate-900">
                          {goal.title}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Target by {formatDateDisplay(goal.target_date)}
                        </p>
                      </div>
                      <GoalStatusBadge goal={goal} />
                    </div>

                    {goal.description && (
                      <p className="mt-2.5 text-xs text-slate-600 line-clamp-2">
                        {goal.description}
                      </p>
                    )}

                    <div className="mt-4 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">
                          Saved{" "}
                          <strong className="text-slate-900 tabular-nums">
                            {formatMoney(goal.saved_amount, goal.currency)}
                          </strong>{" "}
                          of{" "}
                          <strong className="text-slate-900 tabular-nums">
                            {formatMoney(goal.target_amount, goal.currency)}
                          </strong>
                        </span>
                        <span className="font-semibold tabular-nums text-slate-800">
                          {Number(goal.progress).toFixed(1)}%
                        </span>
                      </div>

                      <div
                        className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                        role="progressbar"
                        aria-valuenow={Math.round(progressPct)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${goal.title} progress`}
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="text-slate-500">
                          {Number(goal.over_target_minor || 0) > 0
                            ? `Over target by ${formatMoney(
                                goal.over_target,
                                goal.currency
                              )}`
                            : `${formatMoney(
                                goal.remaining,
                                goal.currency
                              )} remaining`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    {goal.status !== "archived" ? (
                      <button
                        type="button"
                        onClick={() => setContributingGoal(goal)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 transition-colors cursor-pointer"
                      >
                        <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                        Contribute
                      </button>
                    ) : (
                      <span />
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGoal(goal);
                          setFormOpen(true);
                        }}
                        aria-label={`Edit ${goal.title}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchiveToggle(goal)}
                        aria-label={
                          goal.status === "archived"
                            ? `Restore ${goal.title}`
                            : `Archive ${goal.title}`
                        }
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        {goal.status === "archived" ? (
                          <>
                            <ArchiveRestore
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Restore
                          </>
                        ) : (
                          <>
                            <Archive
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Archive
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget(goal);
                        }}
                        aria-label={`Delete ${goal.title}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination
            pagination={pagination}
            onPageChange={(nextPage) => {
              setLoading(true);
              setPage(nextPage);
            }}
          />
        </>
      )}

      <GoalForm
        key={formKey}
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSaveGoal}
        initialGoal={editingGoal}
      />

      <GoalContributionModal
        key={contribKey}
        isOpen={Boolean(contributingGoal)}
        onClose={() => setContributingGoal(null)}
        onSubmit={handleContribute}
        goal={contributingGoal}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        error={deleteError}
        title="Delete savings goal"
        message={
          deleteTarget
            ? `Are you sure you want to permanently delete "${deleteTarget.title}" and its contribution history?`
            : ""
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
