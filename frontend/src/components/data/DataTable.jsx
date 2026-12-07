import { ArrowDownLeft, ArrowUpRight, Pencil, Trash2 } from "lucide-react";
import {
  formatDateDisplay,
  formatMoney,
  PAYMENT_METHOD_LABELS,
} from "../../utils/formatters";
import { CategoryIcon } from "../common";

export default function DataTable({
  items = [],
  onEdit,
  onDelete,
  onView,
}) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
      {/* Mobile card list (360px safe, zero horizontal overflow) */}
      <ul className="divide-y divide-slate-100 md:hidden">
        {items.map((tx) => {
          const isIncome = tx.type === "income";
          return (
            <li key={tx.id} className="p-4 space-y-2.5 transition-colors hover:bg-slate-50/70">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                    style={{ backgroundColor: tx.category?.color || "#64748B" }}
                  >
                    <CategoryIcon name={tx.category?.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onView?.(tx)}
                      className="text-sm font-semibold text-slate-900 hover:text-brand-700 truncate block text-left cursor-pointer"
                    >
                      {tx.title}
                    </button>
                    <p className="text-xs text-slate-500">
                      {tx.category?.name || "Uncategorized"} ·{" "}
                      {formatDateDisplay(tx.date)}
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold tabular-nums shrink-0 ${
                    isIncome
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {isIncome ? (
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {isIncome ? "+" : "-"}
                    {formatMoney(tx.amount, tx.currency)}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                  {PAYMENT_METHOD_LABELS[tx.payment_method] || tx.payment_method}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(tx)}
                    aria-label={`Edit ${tx.title}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(tx)}
                    aria-label={`Delete ${tx.title}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Tablet & Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Title</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Method</th>
              <th className="py-3 px-4 text-right">Amount</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {items.map((tx) => {
              const isIncome = tx.type === "income";
              return (
                <tr key={tx.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                    {formatDateDisplay(tx.date)}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onView?.(tx)}
                      className="font-medium text-slate-900 hover:text-brand-700 text-left cursor-pointer"
                    >
                      {tx.title}
                    </button>
                    {tx.description && (
                      <p className="text-xs text-slate-500 line-clamp-1">
                        {tx.description}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded text-white"
                        style={{
                          backgroundColor: tx.category?.color || "#64748B",
                        }}
                      >
                        <CategoryIcon
                          name={tx.category?.icon}
                          className="h-3.5 w-3.5"
                        />
                      </span>
                      <span className="text-slate-700">
                        {tx.category?.name || "Uncategorized"}
                      </span>
                    </span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                    {PAYMENT_METHOD_LABELS[tx.payment_method] ||
                      tx.payment_method}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap text-right font-semibold tabular-nums">
                    <span
                      className={`inline-flex items-center justify-end gap-1 rounded-lg px-2.5 py-1 ${
                        isIncome
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {isIncome ? (
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isIncome ? "+" : "-"}
                        {formatMoney(tx.amount, tx.currency)}
                      </span>
                    </span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(tx)}
                        aria-label={`Edit ${tx.title}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(tx)}
                        aria-label={`Delete ${tx.title}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
