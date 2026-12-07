import { Wallet, X } from "lucide-react";
import { useEffect } from "react";
import { NavLink } from "react-router-dom";
import { PRIMARY_NAV_ITEMS } from "./navigation";

export default function MobileNav({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex lg:hidden bg-slate-950/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        className="animate-drawer-in w-72 max-w-[85vw] h-full bg-slate-950 text-slate-300 shadow-2xl flex flex-col border-r border-slate-800"
      >
        <div className="flex h-16 items-center justify-between px-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold text-white">
              ExpenseTracker
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-300 hover:bg-slate-900 hover:text-white focus-visible:outline-2 focus-visible:outline-brand-500 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {PRIMARY_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 min-h-11 px-3.5 py-2 rounded-xl text-sm font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-brand-500 ${
                  isActive
                    ? "bg-brand-600/20 text-white ring-1 ring-brand-500/40"
                    : "text-slate-300 hover:bg-slate-900 hover:text-white"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
