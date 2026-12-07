import { Search, X } from "lucide-react";
import { PAYMENT_METHODS } from "../../utils/formatters";
import { Button } from "../common";

export default function FilterBar({
  filters,
  onChange,
  onReset,
  categories = [],
  showTypeFilter = true,
}) {
  const updateField = (key, value) => {
    onChange({ ...filters, [key]: value, page: 1 });
  };

  const filteredCategories = filters.type
    ? categories.filter((c) => c.type === filters.type)
    : categories;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label
            htmlFor="tx-search"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            Search
          </label>
          <div className="relative">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="tx-search"
              type="search"
              value={filters.search || ""}
              onChange={(e) => updateField("search", e.target.value)}
              placeholder="Title or description..."
              className="w-full min-h-11 rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
            />
          </div>
        </div>

        {showTypeFilter && (
          <div>
            <label
              htmlFor="tx-type-filter"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Type
            </label>
            <select
              id="tx-type-filter"
              value={filters.type || ""}
              onChange={(e) =>
                onChange({
                  ...filters,
                  type: e.target.value,
                  category_id: "",
                  page: 1,
                })
              }
              className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              <option value="">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>
        )}

        <div>
          <label
            htmlFor="tx-cat-filter"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            Category
          </label>
          <select
            id="tx-cat-filter"
            value={filters.category_id || ""}
            onChange={(e) => updateField("category_id", e.target.value)}
            className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            <option value="">All categories</option>
            {filteredCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="tx-pm-filter"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            Payment method
          </label>
          <select
            id="tx-pm-filter"
            value={filters.payment_method || ""}
            onChange={(e) => updateField("payment_method", e.target.value)}
            className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            <option value="">All methods</option>
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm.value} value={pm.value}>
                {pm.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label
            htmlFor="tx-start-date"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            From date
          </label>
          <input
            id="tx-start-date"
            type="date"
            value={filters.start_date || ""}
            onChange={(e) => updateField("start_date", e.target.value)}
            className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
          />
        </div>

        <div>
          <label
            htmlFor="tx-end-date"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            To date
          </label>
          <input
            id="tx-end-date"
            type="date"
            value={filters.end_date || ""}
            onChange={(e) => updateField("end_date", e.target.value)}
            className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
          />
        </div>

        <div>
          <label
            htmlFor="tx-sort-by"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            Sort by
          </label>
          <select
            id="tx-sort-by"
            value={filters.sort_by || "date"}
            onChange={(e) => updateField("sort_by", e.target.value)}
            className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            <option value="date">Date</option>
            <option value="amount">Amount</option>
            <option value="title">Title</option>
            <option value="created_at">Created time</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="tx-sort-order"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            Order
          </label>
          <select
            id="tx-sort-order"
            value={filters.sort_order || "desc"}
            onChange={(e) => updateField("sort_order", e.target.value)}
            className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            <option value="desc">Newest / Highest first</option>
            <option value="asc">Oldest / Lowest first</option>
          </select>
        </div>

        <Button variant="secondary" onClick={onReset} className="w-full">
          <X className="h-4 w-4" aria-hidden="true" />
          <span>Reset</span>
        </Button>
      </div>
    </div>
  );
}
