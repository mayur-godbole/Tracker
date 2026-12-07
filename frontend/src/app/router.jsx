import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "../components/layout";
import NotFoundPage from "../pages/NotFoundPage";
import PlaceholderPage from "../pages/PlaceholderPage";

export default function AppRouter() {
  return (
    <Routes>
      {/* Public Auth Routes (implemented in M2-T4) */}
      <Route path="/login" element={<PlaceholderPage title="Sign In" />} />
      <Route
        path="/register"
        element={<PlaceholderPage title="Create Account" />}
      />
      <Route
        path="/forgot-password"
        element={<PlaceholderPage title="Forgot Password" />}
      />
      <Route
        path="/reset-password"
        element={<PlaceholderPage title="Reset Password" />}
      />

      {/* Workspace Routes inside AppShell */}
      <Route element={<AppShell />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route
          path="/dashboard"
          element={<PlaceholderPage title="Dashboard" />}
        />
        <Route
          path="/transactions"
          element={<PlaceholderPage title="Transactions" />}
        />
        <Route path="/income" element={<PlaceholderPage title="Income" />} />
        <Route path="/expenses" element={<PlaceholderPage title="Expenses" />} />
        <Route
          path="/categories"
          element={<PlaceholderPage title="Categories" />}
        />
        <Route path="/budgets" element={<PlaceholderPage title="Budgets" />} />
        <Route
          path="/reports"
          element={<PlaceholderPage title="Reports & Exports" />}
        />
        <Route
          path="/savings-goals"
          element={<PlaceholderPage title="Savings Goals" />}
        />
        <Route path="/profile" element={<PlaceholderPage title="Profile" />} />
        <Route path="/settings" element={<PlaceholderPage title="Settings" />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
