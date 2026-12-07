import { Archive, ArchiveRestore, Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Button,
  CategoryIcon,
  EmptyState,
  ErrorState,
  Loader,
} from "../components/common";
import { ConfirmDialog } from "../components/data";
import CategoryForm from "../components/forms/CategoryForm";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "../services/categoryService";

export default function CategoriesPage() {
  const [activeTab, setActiveTab] = useState("expense");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let active = true;
    listCategories({
      type: activeTab,
      includeArchived,
    })
      .then((items) => {
        if (active) {
          setCategories(items);
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setError(err?.message || "Failed to load categories.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [activeTab, includeArchived, refreshKey]);

  const reload = () => {
    setLoading(true);
    setError("");
    setRefreshKey((k) => k + 1);
  };

  const handleSave = async (payload) => {
    if (editingCategory) {
      await updateCategory(editingCategory.id, payload);
      setFeedback("Category updated.");
    } else {
      await createCategory(payload);
      setFeedback("Category created.");
    }
    reload();
  };

  const handleArchiveToggle = async (cat) => {
    setError("");
    try {
      await updateCategory(cat.id, { is_archived: !cat.is_archived });
      setFeedback(
        cat.is_archived ? "Category restored." : "Category archived."
      );
      reload();
    } catch (err) {
      setError(err?.message || "Unable to update category archive status.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteCategory(deleteTarget.id);
      setDeleteTarget(null);
      setFeedback("Category deleted.");
      reload();
    } catch (err) {
      setDeleteError(err?.message || "Unable to delete category.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div
          role="tablist"
          aria-label="Category types"
          className="inline-flex rounded-lg border border-slate-200 bg-white p-1"
        >
          {["expense", "income"].map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => {
                setLoading(true);
                setActiveTab(tab);
              }}
              className={`min-h-10 px-4 rounded-md text-sm font-medium capitalize cursor-pointer ${
                activeTab === tab
                  ? "bg-brand-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => {
                setLoading(true);
                setIncludeArchived(e.target.checked);
              }}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>Show archived</span>
          </label>
          <Button
            onClick={() => {
              setEditingCategory(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New category</span>
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
        >
          {feedback}
        </div>
      )}

      {loading ? (
        <Loader label="Loading categories..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title={`No ${activeTab} categories`}
          description="Create a category to classify your transactions."
          action={
            <Button
              onClick={() => {
                setEditingCategory(null);
                setFormOpen(true);
              }}
            >
              Add {activeTab} category
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className={`group rounded-2xl border bg-white p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex items-center justify-between gap-3 ${
                cat.is_archived ? "border-slate-200 opacity-70" : "border-slate-200/90"
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-xs transition-transform duration-200 group-hover:scale-105"
                  style={{ backgroundColor: cat.color || "#64748B" }}
                >
                  <CategoryIcon name={cat.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">
                    {cat.name}
                  </p>
                  <p className="text-xs text-slate-500 capitalize">
                    {cat.type}
                    {cat.is_archived ? " · Archived" : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingCategory(cat);
                    setFormOpen(true);
                  }}
                  aria-label={`Edit ${cat.name}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleArchiveToggle(cat)}
                  aria-label={
                    cat.is_archived
                      ? `Restore ${cat.name}`
                      : `Archive ${cat.name}`
                  }
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  {cat.is_archived ? (
                    <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Archive className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError("");
                    setDeleteTarget(cat);
                  }}
                  aria-label={`Delete ${cat.name}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <CategoryForm
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSave}
        initialData={editingCategory}
        defaultType={activeTab}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete category?"
        description={`Delete "${deleteTarget?.name || ""}"? Categories used by existing transactions or budgets cannot be deleted and should be archived instead.`}
        loading={deleting}
        error={deleteError}
      />
    </section>
  );
}
