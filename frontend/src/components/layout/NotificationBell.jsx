import { Bell, Check, CheckCheck, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/notificationService";
import { formatDateDisplay } from "../../utils/formatters";
import ErrorState from "../common/ErrorState";

export default function NotificationBell({ isAuthenticated = false }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busyAll, setBusyAll] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const controller = new AbortController();
    listNotifications({ page: 1, page_size: 10 }, { signal: controller.signal })
      .then((res) => {
        setItems(res.items);
        setUnreadCount(res.unread_count);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Unable to load notifications.");
        setLoading(false);
      });

    const handleRefresh = () => {
      setRefreshKey((k) => k + 1);
    };
    window.addEventListener("tracker:notifications-changed", handleRefresh);
    return () => {
      controller.abort();
      window.removeEventListener("tracker:notifications-changed", handleRefresh);
    };
  }, [isAuthenticated, refreshKey]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const triggerReload = () => {
    setLoading(true);
    setError("");
    setRefreshKey((k) => k + 1);
  };

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next && isAuthenticated) {
      triggerReload();
    }
  };

  const handleMarkOne = async (id) => {
    try {
      await markNotificationRead(id);
      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, is_read: true } : item
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      setError(err?.message || "Failed to mark notification as read.");
    }
  };

  const handleMarkAll = async () => {
    setBusyAll(true);
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((item) => ({ ...item, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(err?.message || "Failed to mark all notifications as read.");
    } finally {
      setBusyAll(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : "Notifications"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-brand-600 cursor-pointer"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-xs">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="animate-modal-pop absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 bg-slate-50/70">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Notifications
              </h2>
              <p className="text-xs text-slate-500">
                {unreadCount} unread {unreadCount === 1 ? "alert" : "alerts"}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={busyAll}
                  onClick={handleMarkAll}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50 cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto p-3 space-y-2">
            {loading && items.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">
                Loading notifications...
              </p>
            )}

            {!loading && error && (
              <ErrorState
                title="Unable to load alerts"
                message={error}
                onRetry={triggerReload}
              />
            )}

            {!loading && !error && items.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-500">
                You are all caught up — no notifications yet.
              </p>
            )}

            {!error &&
              items.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    item.is_read
                      ? "border-slate-100 bg-white text-slate-600"
                      : "border-brand-200/80 bg-brand-50/40 text-slate-900"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold">{item.title}</p>
                    {!item.is_read && (
                      <button
                        type="button"
                        onClick={() => handleMarkOne(item.id)}
                        aria-label={`Mark "${item.title}" as read`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50 cursor-pointer"
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Read
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {item.message}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {formatDateDisplay(String(item.created_at).slice(0, 10))}
                  </p>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
