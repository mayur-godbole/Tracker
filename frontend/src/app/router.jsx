import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "../components/auth/ProtectedRoute";
import PublicOnlyRoute from "../components/auth/PublicOnlyRoute";
import { AppShell } from "../components/layout";
import CategoriesPage from "../pages/CategoriesPage";
import ExpensesPage from "../pages/ExpensesPage";
import IncomePage from "../pages/IncomePage";
import NotFoundPage from "../pages/NotFoundPage";
import PlaceholderPage from "../pages/PlaceholderPage";
import TransactionsPage from "../pages/TransactionsPage";
import ForgotPasswordPage from "../pages/auth/ForgotPasswordPage";
import LoginPage from "../pages/auth/LoginPage";
import RegisterPage from "../pages/auth/RegisterPage";
import ResetPasswordPage from "../pages/auth/ResetPasswordPage";

export default function AppRouter() {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Protected Workspace Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route
            path="/dashboard"
            element={
              <PlaceholderPage
                title="Dashboard"
                description="Financial overview and Recharts analytics are scheduled in Milestone 3."
              />
            }
          />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/income" element={<IncomePage />} />
          <Route path="/expenses" element={<ExpensesPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route
            path="/budgets"
            element={
              <PlaceholderPage
                title="Budgets"
                description="Monthly budgets and threshold alerts are scheduled in Milestone 4."
              />
            }
          />
          <Route
            path="/reports"
            element={
              <PlaceholderPage
                title="Reports & Exports"
                description="Period reports and CSV/PDF exports are scheduled in Milestone 5."
              />
            }
          />
          <Route
            path="/savings-goals"
            element={
              <PlaceholderPage
                title="Savings Goals"
                description="Savings goals and contributions are scheduled in Milestone 4."
              />
            }
          />
          <Route
            path="/profile"
            element={
              <PlaceholderPage
                title="Profile"
                description="Profile management is scheduled in Milestone 5."
              />
            }
          />
          <Route
            path="/settings"
            element={
              <PlaceholderPage
                title="Settings"
                description="Preferences and password settings are scheduled in Milestone 5."
              />
            }
          />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
