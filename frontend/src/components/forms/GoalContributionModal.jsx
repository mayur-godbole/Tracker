import { useState } from "react";
import { formatMoney } from "../../utils/formatters";
import { Button, Input, Modal } from "../common";

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function GoalContributionModal({
  isOpen,
  onClose,
  onSubmit,
  goal = null,
}) {
  const [type, setType] = useState("deposit");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayIso);
  const [note, setNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!goal) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    const numeric = Number(amount);
    if (!amount || !Number.isFinite(numeric) || numeric <= 0) {
      errors.amount = "Enter a valid positive amount.";
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      errors.date = "Select a valid date.";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setServerError("");
    setSubmitting(true);

    try {
      await onSubmit(goal.id, {
        type,
        amount: String(amount).trim(),
        date,
        note: note.trim(),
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
      setServerError(err?.message || "Unable to record contribution.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Update Progress: ${goal.title}`}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 flex items-center justify-between">
          <span>Current saved balance</span>
          <strong className="text-slate-900 tabular-nums">
            {formatMoney(goal.saved_amount, goal.currency)} /{" "}
            {formatMoney(goal.target_amount, goal.currency)}
          </strong>
        </div>

        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            {serverError}
          </div>
        )}

        <div
          role="group"
          aria-label="Contribution type"
          className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1"
        >
          {[
            { value: "deposit", label: "Deposit (+)" },
            { value: "withdrawal", label: "Withdraw (-)" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setType(opt.value)}
              aria-pressed={type === opt.value}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                type === opt.value
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="contrib-amount"
            label="Amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="5000.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={fieldErrors.amount}
            required
          />

          <Input
            id="contrib-date"
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            error={fieldErrors.date}
            required
          />
        </div>

        <Input
          id="contrib-note"
          label="Note (optional)"
          placeholder="e.g. Monthly transfer"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={fieldErrors.note}
        />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {type === "withdrawal" ? "Record Withdrawal" : "Add Deposit"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
