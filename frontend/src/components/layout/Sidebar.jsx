import { Wallet } from "lucide-react";
import { useContext } from "react";
import { NavLink } from "react-router-dom";
import { AuthContext } from "../../context/authContextValue";
import { PRIMARY_NAV_ITEMS } from "./navigation";

export default function Sidebar() {
  const auth = useContext(AuthContext);
  const initials = auth?.user?.full_name
    ? auth.user.full_name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join("")
    : "ET";

  return (
    <aside
      aria-label="Primary navigation"
      className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 bg-slate-950 text-slate-300 border-r border-slate-800"
    >
      <div className="flex h-16 items-center gap-3 px-5 border-b border-slate-800/80">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/30">
          <Wallet className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <span className="text-base font-semibold text-white tracking-tight block leading-tight">
            ExpenseTracker
          </span>
          <span className="text-[11px] font-medium text-slate-400">
            Personal Finance
          </span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {PRIMARY_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `group flex items-center gap-3 min-h-11 px-3.5 py-2 rounded-xl text-sm font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-brand-500 ${
                isActive
                  ? "bg-brand-600/20 text-white shadow-xs ring-1 ring-brand-500/40"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white hover:translate-x-0.5"
              }`
            }
          >
            <Icon
              className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-110"
              aria-hidden="true"
            />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {auth?.user && (
        <div className="p-3 border-t border-slate-800/80">
          <div className="flex items-center gap-3 rounded-xl bg-slate-900/90 px-3 py-2.5 ring-1 ring-slate-800">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600/25 text-xs font-semibold text-brand-100 ring-1 ring-brand-500/40">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">
                {auth.user.full_name}
              </p>
              <p className="text-xs text-slate-400 truncate">
                {auth.user.email}
              </p>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
