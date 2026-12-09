import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  Loader,
  Modal,
} from "../../components/common";
import {
  ConfirmDialog,
  DataTable,
  FilterBar,
  Pagination,
} from "../../components/data";
import TransactionForm from "../../components/forms/TransactionForm";
import { listCategories } from "../../services/categoryService";
import { notifyNotificationsChanged } from "../../services/notificationService";
import {
  createExpense,
  createIncome,
  createTransaction,
  deleteTransaction,
  listExpenses,
  listIncome,
  listTransactions,
  updateTransaction,
} from "../../services/transactionService";
import {
  formatDateDisplay,
  formatMoney,
  getMonthDateBounds,
  PAYMENT_METHOD_LABELS,
} from "../../utils/formatters";

const INITIAL_FILTERS = {
  page: 1,
  page_size: 20,
  search: "",
  type: "",
  category_id: "",
  payment_method: "",
  start_date: "",
  end_date: "",
  sort_by: "date",
  sort_order: "desc",
};

export default function TransactionLedgerView({ mode = "all" }) {
  const forcedType = mode === "income" || mode === "expense" ? mode : null;
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [refreshKey, setRefreshKey] = useState(0);
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    page_size: 20,
    total_items: 0,
    total_pages: 0,
  });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [viewingTx, setViewingTx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let active = true;
    listCategories({ type: forcedType || undefined, includeArchived: true })
      .then((cats) => {
        if (active) setCategories(cats);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, [forcedType]);

  useEffect(() => {
    let active = true;
    const fetcher =
      forcedType === "income"
        ? listIncome
        : forcedType === "expense"
          ? listExpenses
          : listTransactions;

    fetcher(filters)
      .then((res) => {
        if (active) {
          setItems(res.items);
          setPagination(res.pagination);
          setSummary(res.summary || null);
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setError(err?.message || "Failed to load transactions.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters, forcedType, refreshKey]);

  const reload = () => {
    setLoading(true);
    setError("");
    setRefreshKey((k) => k + 1);
  };

  const updateFilters = (nextFilters) => {
    setLoading(true);
    setFilters(nextFilters);
  };

  const categoryTotals = useMemo(() => {
    if (!forcedType || items.length === 0) return [];
    const grouped = new Map();
    items.forEach((tx) => {
      const key = tx.category?.name || "Uncategorized";
      const prev = grouped.get(key) || {
        name: key,
        minor: 0,
        currency: tx.currency,
      };
      prev.minor += Number(tx.amount_minor || 0);
      grouped.set(key, prev);
    });
    return Array.from(grouped.values()).sort((a, b) => b.minor - a.minor);
  }, [items, forcedType]);

  const handleSave = async (payload) => {
    if (editingTx) {
      await updateTransaction(editingTx.id, payload);
      setFeedback("Transaction updated.");
    } else if (forcedType === "income") {
      await createIncome(payload);
      setFeedback("Income entry added.");
    } else if (forcedType === "expense") {
      await createExpense(payload);
      setFeedback("Expense entry added.");
    } else {
      await createTransaction(payload);
      setFeedback("Transaction added.");
    }
    notifyNotificationsChanged();
    reload();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteTransaction(deleteTarget.id);
      setDeleteTarget(null);
      setFeedback("Transaction deleted.");
      notifyNotificationsChanged();
      reload();
    } catch (err) {
      setDeleteError(err?.message || "Unable to delete transaction.");
    } finally {
      setDeleting(false);
    }
  };

  const applyQuickPeriod = (monthOffset) => {
    setLoading(true);
    if (monthOffset === null) {
      setFilters((prev) => ({
        ...prev,
        start_date: "",
        end_date: "",
        page: 1,
      })); 
      return;
    }
    const bounds = getMonthDateBounds(monthOffset);
    setFilters((prev) => ({ ...prev, ...bounds, page: 1 }));
  };

  const addButtonLabel =
    forcedType === "income"
      ? "Add income"
      : forcedType === "expense"
        ? "Add expense"
        : "Add transaction";

  return (
    <section className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {forcedType ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-xs flex items-center gap-4">
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                forcedType === "income"
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                  : "bg-red-50 text-red-700 ring-1 ring-red-200"
              }`}
            >
              {forcedType === "income" ? (
                <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ArrowDownLeft className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                {forcedType === "income"
                  ? "Filtered Total Income"
                  : "Filtered Total Expenses"}
              </p>
              <p className="text-xl font-semibold text-slate-900 tabular-nums">
                {summary
                  ? formatMoney(summary.total, summary.currency)
                  : "—"}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            Search, filter, sort, and manage all income and expense records.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {forcedType === "expense" && (
            <div className="flex flex-wrap gap-1.5">
              <Button variant="secondary" onClick={() => applyQuickPeriod(0)}>
                This month
              </Button>
              <Button variant="secondary" onClick={() => applyQuickPeriod(-1)}>
                Last month
              </Button>
              <Button variant="ghost" onClick={() => applyQuickPeriod(null)}>
                All dates
              </Button>
            </div>
          )}
          <Button
            onClick={() => {
              setEditingTx(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{addButtonLabel}</span>
          </Button>
        </div>
      </div>

      {forcedType && categoryTotals.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {categoryTotals.map((row) => (
            <span
              key={row.name}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700"
            >
              <span>{row.name}:</span>
              <span className="font-semibold text-slate-900">
                {formatMoney(row.minor / 100, row.currency)}
              </span>
            </span>
          ))}
        </div>
      )}

      <FilterBar
        filters={filters}
        onChange={updateFilters}
        onReset={() => updateFilters(INITIAL_FILTERS)}
        categories={categories}
        showTypeFilter={!forcedType}
      />

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
        >
          {feedback}
        </div>
      )}

      {loading ? (
        <Loader label="Loading transactions..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title="No matching transactions"
          description="Try adjusting your filters or record a new entry."
          action={
            <Button
              onClick={() => {
                setEditingTx(null);
                setFormOpen(true);
              }}
            >
              {addButtonLabel}
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <DataTable
            items={items}
            onView={setViewingTx}
            onEdit={(tx) => {
              setEditingTx(tx);
              setFormOpen(true);
            }}
            onDelete={(tx) => {
              setDeleteError("");
              setDeleteTarget(tx);
            }}
          />
          <Pagination
            pagination={pagination}
            onPageChange={(nextPage) =>
              updateFilters({ ...filters, page: nextPage })
            }
          />
        </div>
      )}

      <TransactionForm
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSave}
        categories={categories}
        initialData={editingTx}
        forcedType={forcedType}
      />

      <Modal
        isOpen={Boolean(viewingTx)}
        onClose={() => setViewingTx(null)}
        title="Transaction details"
        footer={
          <Button variant="secondary" onClick={() => setViewingTx(null)}>
            Close
          </Button>
        }
      >
        {viewingTx && (
          <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-sm">
            <dt className="text-slate-500">Title</dt>
            <dd className="font-medium text-slate-900">{viewingTx.title}</dd>
            <dt className="text-slate-500">Amount</dt>
            <dd className="font-semibold text-slate-900">
              {viewingTx.type === "income" ? "+" : "-"}
              {formatMoney(viewingTx.amount, viewingTx.currency)}
            </dd>
            <dt className="text-slate-500">Type</dt>
            <dd className="capitalize text-slate-900">{viewingTx.type}</dd>
            <dt className="text-slate-500">Category</dt>
            <dd className="text-slate-900">{viewingTx.category?.name}</dd>
            <dt className="text-slate-500">Date</dt>
            <dd className="text-slate-900">{formatDateDisplay(viewingTx.date)}</dd>
            <dt className="text-slate-500">Payment method</dt>
            <dd className="text-slate-900">
              {PAYMENT_METHOD_LABELS[viewingTx.payment_method] ||
                viewingTx.payment_method}
            </dd>
            <dt className="text-slate-500">Description</dt>
            <dd className="text-slate-900">{viewingTx.description || "—"}</dd>
          </dl>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete transaction?"
        description={`Permanently delete "${deleteTarget?.title || ""}"? This updates your ledger and totals immediately.`}
        loading={deleting}
        error={deleteError}
      />
    </section>
  );
}
