import { Bell, CheckCircle2, LogOut, Menu, WifiOff } from "lucide-react";
import { useContext, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/authContextValue";
import { checkHealth } from "../../services/systemService";
import { PRIMARY_NAV_ITEMS } from "./navigation";

export default function Header({ onOpenMobileNav }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const auth = useContext(AuthContext);
  const [apiStatus, setApiStatus] = useState("checking");

  useEffect(() => {
    const controller = new AbortController();
    checkHealth({ signal: controller.signal })
      .then((data) => {
        setApiStatus(data?.status === "ok" ? "ok" : "error");
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          setApiStatus("error");
        }
      });
    return () => controller.abort();
  }, []);

  const currentItem = PRIMARY_NAV_ITEMS.find((item) =>
    pathname.startsWith(item.to)
  );
  const pageTitle = currentItem?.label || "Personal Expense Tracker";

  const handleLogout = async () => {
    if (!auth?.logout) return;
    await auth.logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="h-16 shrink-0 border-b border-slate-200 bg-white px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600 cursor-pointer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <h1 className="text-lg font-semibold text-slate-900 truncate">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <span
          role="status"
          aria-live="polite"
          className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border ${
            apiStatus === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : apiStatus === "error"
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : "bg-slate-100 text-slate-600 border-slate-200"
          }`}
        >
          {apiStatus === "ok" ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>API Connected</span>
            </>
          ) : apiStatus === "error" ? (
            <>
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>API Offline</span>
            </>
          ) : (
            <span>Checking API...</span>
          )}
        </span>

        {auth?.user && (
          <span className="hidden sm:inline text-sm font-medium text-slate-700 max-w-36 truncate">
            {auth.user.full_name}
          </span>
        )}

        <button
          type="button"
          aria-label="Notifications"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600 cursor-pointer"
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
        </button>

        {auth?.isAuthenticated && (
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600 cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        )}
      </div>
    </header>
  );
}
