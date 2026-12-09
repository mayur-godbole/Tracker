import { useState } from "react";
import { Button, Input, Modal } from "../common";

function currentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function parseThresholdsInput(rawText) {
  const parts = String(rawText || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return { error: "Enter at least one threshold (1–100)." };

  const parsed = [];
  const seen = new Set();
  for (const part of parts) {
    if (!/^\d+$/.test(part)) {
      return { error: "Thresholds must be whole numbers between 1 and 100." };
    }
    const num = Number(part);
    if (num < 1 || num > 100) {
      return { error: "Thresholds must be between 1 and 100." };
    }
    if (!seen.has(num)) {
      seen.add(num);
      parsed.push(num);
    }
  }
  return { values: parsed.sort((a, b) => a - b) };
}

export default function BudgetForm({
  isOpen,
  onClose,
  onSubmit,
  initialBudget = null,
  categories = [],
  defaultMonth = "",
}) {
  const isEditing = Boolean(initialBudget);
  const [name, setName] = useState(initialBudget?.name || "");
  const [amount, setAmount] = useState(initialBudget?.amount || "");
  const [month, setMonth] = useState(
    initialBudget?.month || defaultMonth || currentMonthValue()
  );
  const [categoryId, setCategoryId] = useState(
    initialBudget?.category_id ? String(initialBudget.category_id) : ""
  );
  const [thresholdsText, setThresholdsText] = useState(
    (initialBudget?.alert_thresholds || [80, 100]).join(", ")
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const expenseCategories = (categories || []).filter(
    (c) => c.type === "expense" && !c.is_archived
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    const trimmedName = name.trim();
    if (!trimmedName) errors.name = "Budget name is required.";
    else if (trimmedName.length > 80)
      errors.name = "Budget name cannot exceed 80 characters.";

    const numericAmount = Number(amount);
    if (!amount || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      errors.amount = "Enter a valid positive budget amount.";
    }

    if (!isEditing && !/^\d{4}-\d{2}$/.test(month)) {
      errors.month = "Select a valid month (YYYY-MM).";
    }

    const parsedThresholds = parseThresholdsInput(thresholdsText);
    if (parsedThresholds.error) {
      errors.alert_thresholds = parsedThresholds.error;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setServerError("");
    setSubmitting(true);

    try {
      const payload = isEditing
        ? {
            name: trimmedName,
            amount: String(amount).trim(),
            alert_thresholds: parsedThresholds.values,
          }
        : {
            name: trimmedName,
            amount: String(amount).trim(),
            month,
            category_id: categoryId ? Number(categoryId) : null,
            alert_thresholds: parsedThresholds.values,
          };
      await onSubmit(payload);
      onClose();
    } catch (err) {
      if (Array.isArray(err?.errors) && err.errors.length > 0) {
        const mapped = {};
        err.errors.forEach((item) => {
          if (item.field) mapped[item.field] = item.message;
        });
        setFieldErrors(mapped);
      }
      setServerError(err?.message || "Unable to save budget.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit Monthly Budget" : "Create Monthly Budget"}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            {serverError}
          </div>
        )}

        <Input
          id="budget-name"
          label="Budget name"
          placeholder="e.g. Monthly Groceries Cap"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldErrors.name}
          required
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="budget-amount"
            label="Limit amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="10000.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={fieldErrors.amount}
            required
          />

          <Input
            id="budget-month"
            label="Month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            error={fieldErrors.month}
            disabled={isEditing}
            required
          />
        </div>

        <div>
          <label
            htmlFor="budget-category"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Scope
          </label>
          <select
            id="budget-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={isEditing}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          >
            <option value="">Overall Monthly Budget (All Expenses)</option>
            {expenseCategories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.name}
              </option>
            ))}
          </select>
          {fieldErrors.category_id && (
            <p className="mt-1 text-xs text-red-600">
              {fieldErrors.category_id}
            </p>
          )}
        </div>

        <Input
          id="budget-thresholds"
          label="Alert thresholds (%)"
          placeholder="80, 100"
          value={thresholdsText}
          onChange={(e) => setThresholdsText(e.target.value)}
          error={fieldErrors.alert_thresholds}
          hint="Comma-separated percentages (1–100) when notifications trigger once per month."
        />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? "Save Changes" : "Create Budget"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
