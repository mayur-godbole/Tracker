import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Input } from "../../components/common";
import { requestPasswordReset } from "../../services/authService";
import AuthCardLayout from "./AuthCardLayout";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setFieldError("Email is required.");
      return;
    }

    setFieldError("");
    setErrorMessage("");
    setStatusMessage("");
    setSubmitting(true);
    try {
      const res = await requestPasswordReset({ email: email.trim() });
      setStatusMessage(
        res?.message ||
          "If an account exists for this email, a password reset link has been sent."
      );
    } catch (err) {
      setErrorMessage(err?.message || "Unable to process password reset request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardLayout
      title="Forgot password"
      subtitle="Enter your email address to receive a time-limited reset link."
    >
      {statusMessage && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
        >
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldError}
          placeholder="you@example.com"
        />

        <Button type="submit" loading={submitting} className="w-full">
          Send reset link
        </Button>
      </form>

      <div className="mt-6 flex items-center justify-between text-sm text-slate-600">
        <Link to="/login" className="font-medium text-brand-700 hover:underline">
          Back to sign in
        </Link>
        <Link
          to="/reset-password"
          className="font-medium text-brand-700 hover:underline"
        >
          Have a reset token?
        </Link>
      </div>
    </AuthCardLayout>
  );
}
