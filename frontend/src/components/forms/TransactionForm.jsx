import { useState } from "react";
import { PAYMENT_METHODS } from "../../utils/formatters";
import { Button, Input, Modal } from "../common";

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function TransactionFormContent({
  onClose,
  onSubmit,
  categories,
  initialData,
  forcedType,
}) {
  const isEditing = Boolean(initialData);
  const initialType = initialData?.type || forcedType || "expense";
  const initialMatching = categories.filter(
    (c) =>
      c.type === initialType &&
      (!c.is_archived || String(c.id) === String(initialData?.category_id))
  );

  const [title, setTitle] = useState(initialData?.title || "");
  const [amount, setAmount] = useState(initialData?.amount || "");
  const [type, setType] = useState(initialType);
  const [categoryId, setCategoryId] = useState(
    initialData?.category_id
      ? String(initialData.category_id)
      : initialMatching[0]
        ? String(initialMatching[0].id)
        : ""
  );
  const [date, setDate] = useState(initialData?.date || todayIso());
  const [paymentMethod, setPaymentMethod] = useState(
    initialData?.payment_method || "upi"
  );
  const [description, setDescription] = useState(
    initialData?.description || ""
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const availableCategories = categories.filter(
    (c) =>
      c.type === type &&
      (!c.is_archived || String(c.id) === String(initialData?.category_id))
  );

  const handleTypeChange = (nextType) => {
    setType(nextType);
    const matching = categories.filter(
      (c) => c.type === nextType && !c.is_archived
    );
    setCategoryId(matching[0] ? String(matching[0].id) : "");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!title.trim()) errs.title = "Title is required.";
    const parsedAmount = Number(amount);
    if (!amount || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      errs.amount = "Amount must be greater than zero.";
    }
    if (!categoryId) errs.category_id = "Select a category.";
    if (!date) errs.date = "Date is required.";

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setFormError("");
    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        amount: String(amount).trim(),
        type: forcedType || type,
        category_id: Number(categoryId),
        date,
        payment_method: paymentMethod,
        description: description.trim(),
      });
      onClose();
    } catch (err) {
      const next = {};
      (err?.errors || []).forEach((item) => {
        if (item.field) next[item.field] = item.message;
      });
      setFieldErrors(next);
      setFormError(err?.message || "Unable to save transaction.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={
        isEditing
          ? "Edit transaction"
          : forcedType === "income"
            ? "Add income"
            : forcedType === "expense"
              ? "Add expense"
              : "Add transaction"
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="transaction-form" loading={submitting}>
            {isEditing ? "Save changes" : "Save transaction"}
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
        id="transaction-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <Input
          label="Title"
          name="title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={fieldErrors.title}
          placeholder="e.g., Weekly groceries"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Amount"
            name="amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={fieldErrors.amount}
            placeholder="0.00"
          />

          {!forcedType ? (
            <div>
              <label
                htmlFor="tx-form-type"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Type <span className="text-red-600">*</span>
              </label>
              <select
                id="tx-form-type"
                value={type}
                onChange={(e) => handleTypeChange(e.target.value)}
                className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
          ) : (
            <Input
              label="Date"
              name="date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              error={fieldErrors.date}
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="tx-form-category"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Category <span className="text-red-600">*</span>
            </label>
            <select
              id="tx-form-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              aria-invalid={Boolean(fieldErrors.category_id)}
              className={`w-full min-h-11 rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 ${
                fieldErrors.category_id
                  ? "border-red-500 focus-visible:outline-red-600"
                  : "border-slate-300 focus-visible:outline-brand-600"
              }`}
            >
              <option value="">Select category</option>
              {availableCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.is_archived ? " (Archived)" : ""}
                </option>
              ))}
            </select>
            {fieldErrors.category_id && (
              <p role="alert" className="mt-1.5 text-xs text-red-600">
                {fieldErrors.category_id}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="tx-form-pm"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Payment method <span className="text-red-600">*</span>
            </label>
            <select
              id="tx-form-pm"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm.value} value={pm.value}>
                  {pm.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!forcedType && (
          <Input
            label="Date"
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            error={fieldErrors.date}
          />
        )}

        <div>
          <label
            htmlFor="tx-form-desc"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Description
          </label>
          <textarea
            id="tx-form-desc"
            rows={2}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional notes..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
          />
          {fieldErrors.description && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {fieldErrors.description}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}

export default function TransactionForm({
  isOpen,
  onClose,
  onSubmit,
  categories = [],
  initialData = null,
  forcedType = null,
}) {
  if (!isOpen) return null;
  const formKey = `${initialData?.id ?? "new"}-${forcedType ?? "any"}-${categories.length}`;
  return (
    <TransactionFormContent
      key={formKey}
      onClose={onClose}
      onSubmit={onSubmit}
      categories={categories}
      initialData={initialData}
      forcedType={forcedType}
    />
  );
}
