import { useState } from "react";
import {
  CATEGORY_COLOR_SWATCHES,
  CATEGORY_ICON_OPTIONS,
} from "../../utils/formatters";
import { Button, CategoryIcon, Input, Modal } from "../common";

function CategoryFormContent({ onClose, onSubmit, initialData, defaultType }) {
  const isEditing = Boolean(initialData);
  const [name, setName] = useState(initialData?.name || "");
  const [type, setType] = useState(initialData?.type || defaultType);
  const [icon, setIcon] = useState(initialData?.icon || "tag");
  const [color, setColor] = useState(initialData?.color || "#E59A3A");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    const errs = {};
    if (trimmed.length < 2 || trimmed.length > 40) {
      errs.name = "Category name must be between 2 and 40 characters.";
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(color.trim())) {
      errs.color = "Color must be a 6-digit hex code like #E59A3A.";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setFormError("");
    setSubmitting(true);
    try {
      const payload = isEditing
        ? { name: trimmed, icon, color: color.trim().toUpperCase() }
        : { name: trimmed, type, icon, color: color.trim().toUpperCase() };
      await onSubmit(payload);
      onClose();
    } catch (err) {
      const next = {};
      (err?.errors || []).forEach((item) => {
        if (item.field) next[item.field] = item.message;
      });
      setFieldErrors(next);
      setFormError(err?.message || "Unable to save category.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={isEditing ? "Edit category" : "New category"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" loading={submitting}>
            {isEditing ? "Save changes" : "Create category"}
          </Button>
        </>
      }
    >
      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {formError}
        </div>
      )}

      <form
        id="category-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <Input
          label="Category name"
          name="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldErrors.name}
          placeholder="e.g., Groceries"
        />

        {!isEditing && (
          <div>
            <label
              htmlFor="category-type"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Type <span className="text-red-600">*</span>
            </label>
            <select
              id="category-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </div>
        )}

        <div>
          <p className="block text-sm font-medium text-slate-700 mb-1.5">
            Icon
          </p>
          <div className="grid grid-cols-6 gap-2">
            {CATEGORY_ICON_OPTIONS.map((iconKey) => (
              <button
                key={iconKey}
                type="button"
                onClick={() => setIcon(iconKey)}
                aria-label={`Select ${iconKey} icon`}
                aria-pressed={icon === iconKey}
                className={`flex h-10 items-center justify-center rounded-lg border cursor-pointer ${
                  icon === iconKey
                    ? "border-brand-700 bg-brand-50 text-brand-700"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <CategoryIcon name={iconKey} className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="block text-sm font-medium text-slate-700 mb-1.5">
            Color
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORY_COLOR_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setColor(swatch)}
                aria-label={`Select color ${swatch}`}
                aria-pressed={color.toUpperCase() === swatch}
                className={`h-8 w-8 rounded-full border-2 cursor-pointer ${
                  color.toUpperCase() === swatch
                    ? "border-slate-900 scale-110"
                    : "border-transparent"
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>
          {fieldErrors.color && (
            <p role="alert" className="mt-1.5 text-xs text-red-600">
              {fieldErrors.color}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}

export default function CategoryForm({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  defaultType = "expense",
}) {
  if (!isOpen) return null;
  const formKey = `${initialData?.id ?? "new"}-${defaultType}`;
  return (
    <CategoryFormContent
      key={formKey}
      onClose={onClose}
      onSubmit={onSubmit}
      initialData={initialData}
      defaultType={defaultType}
    />
  );
}
