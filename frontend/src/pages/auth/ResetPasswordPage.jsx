import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button, Input } from "../../components/common";
import { confirmPasswordReset } from "../../services/authService";
import AuthCardLayout from "./AuthCardLayout";
import PasswordInput from "./PasswordInput";
import PasswordStrengthMeter from "./PasswordStrengthMeter";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [token, setToken] = useState(() => searchParams.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!token.trim()) errs.token = "Reset token is required.";
    if (newPassword.length < 10) {
      errs.new_password = "Password must be at least 10 characters.";
    }
    if (newPassword !== confirmPassword) {
      errs.confirm_password = "Passwords do not match.";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setFormError("");
    setSubmitting(true);
    try {
      await confirmPasswordReset({
        token: token.trim(),
        new_password: newPassword,
      });
      navigate("/login", {
        replace: true,
        state: {
          registeredMessage: "Password reset complete. Sign in with your new password.",
        },
      });
    } catch (err) {
      const nextErrors = {};
      (err?.errors || []).forEach((item) => {
        if (item.field) nextErrors[item.field] = item.message;
      });
      setFieldErrors(nextErrors);
      setFormError(err?.message || "Invalid or expired reset token.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardLayout
      title="Reset password"
      subtitle="Set a new password using your single-use reset token."
    >
      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Reset token"
          name="token"
          required
          value={token}
          onChange={(e) => setToken(e.target.value)}
          error={fieldErrors.token}
          placeholder="Paste reset token"
        />

        <div>
          <PasswordInput
            label="New password"
            name="new_password"
            autoComplete="new-password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            error={fieldErrors.new_password}
            helperText="10–128 characters with uppercase, lowercase, number, and special symbol."
          />
          <PasswordStrengthMeter password={newPassword} />
        </div>

        <PasswordInput
          label="Confirm new password"
          name="confirm_password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirm_password}
        />

        <Button type="submit" loading={submitting} className="w-full">
          Reset password
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        <Link to="/login" className="font-medium text-brand-700 hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthCardLayout>
  );
}
