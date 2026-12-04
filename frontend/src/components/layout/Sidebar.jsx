import { Wallet } from "lucide-react";
import { NavLink } from "react-router-dom";
import { PRIMARY_NAV_ITEMS } from "./navigation";

export default function Sidebar() {
  return (
    <aside
      aria-label="Primary navigation"
      className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 border-r border-slate-200 bg-white"
    >
      <div className="flex h-16 items-center gap-2.5 px-5 border-b border-slate-200">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-700 text-white">
          <Wallet className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="text-base font-semibold text-slate-900">
          ExpenseTracker
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {PRIMARY_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 min-h-11 px-3 py-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-600 ${
                isActive
                  ? "bg-brand-50 text-brand-700"
                  : "text-slate-700 hover:bg-slate-100"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
