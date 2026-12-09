import { useState } from "react";
import { Button, Input, Modal } from "../common";

export default function GoalForm({
  isOpen,
  onClose,
  onSubmit,
  initialGoal = null,
}) {
  const isEditing = Boolean(initialGoal);
  const [title, setTitle] = useState(initialGoal?.title || "");
  const [targetAmount, setTargetAmount] = useState(
    initialGoal?.target_amount || ""
  );
  const [targetDate, setTargetDate] = useState(initialGoal?.target_date || "");
  const [description, setDescription] = useState(
    initialGoal?.description || ""
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      errors.title = "Goal title must be at least 2 characters.";
    } else if (trimmedTitle.length > 80) {
      errors.title = "Goal title cannot exceed 80 characters.";
    }

    const numericTarget = Number(targetAmount);
    if (!targetAmount || !Number.isFinite(numericTarget) || numericTarget <= 0) {
      errors.target_amount = "Enter a valid positive target amount.";
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      errors.target_date = "Select a valid target date.";
    }

    if (description.trim().length > 500) {
      errors.description = "Description cannot exceed 500 characters.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setServerError("");
    setSubmitting(true);

    try {
      await onSubmit({
        title: trimmedTitle,
        target_amount: String(targetAmount).trim(),
        target_date: targetDate,
        description: description.trim(),
      });
      onClose();
    } catch (err) {
      if (Array.isArray(err?.errors) && err.errors.length > 0) {
        const mapped = {};
        err.errors.forEach((item) => {
          if (item.field) mapped[item.field] = item.message;
        });
        setFieldErrors(mapped);
      }
      setServerError(err?.message || "Unable to save savings goal.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit Savings Goal" : "Create Savings Goal"}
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
          id="goal-title"
          label="Goal title"
          placeholder="e.g. Emergency Fund"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={fieldErrors.title}
          required
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="goal-target-amount"
            label="Target amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="50000.00"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
            error={fieldErrors.target_amount}
            required
          />

          <Input
            id="goal-target-date"
            label="Target date"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            error={fieldErrors.target_date}
            required
          />
        </div>

        <div>
          <label
            htmlFor="goal-description"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Description (optional)
          </label>
          <textarea
            id="goal-description"
            rows={3}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Why this goal matters..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none"
          />
          {fieldErrors.description && (
            <p className="mt-1 text-xs text-red-600">
              {fieldErrors.description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? "Save Changes" : "Create Goal"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
