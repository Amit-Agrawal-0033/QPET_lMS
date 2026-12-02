"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Bell,
  CheckCheck,
  IndianRupee,
  Clock,
  Award,
  UserCheck,
  BookOpen,
  Megaphone,
  Info,
  Trash2,
  Send,
} from "lucide-react";

interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  type: "registration" | "enrollment" | "fee" | "emi" | "certificate" | "announcement" | "system";
  link?: string;
  isRead: boolean;
  createdBy?: string;
  createdAt: string;
}

interface NotificationBellProps {
  role?: "admin" | "trainer" | "student";
  accent?: "blue" | "purple" | "teal";
}

function formatTimeAgo(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function getTypeStyle(type: NotificationItem["type"]) {
  switch (type) {
    case "fee":
      return {
        icon: IndianRupee,
        bg: "bg-emerald-50 text-emerald-600 border-emerald-200/70",
      };
    case "emi":
      return {
        icon: Clock,
        bg: "bg-amber-50 text-amber-600 border-amber-200/70",
      };
    case "certificate":
      return {
        icon: Award,
        bg: "bg-indigo-50 text-indigo-600 border-indigo-200/70",
      };
    case "registration":
      return {
        icon: UserCheck,
        bg: "bg-blue-50 text-blue-600 border-blue-200/70",
      };
    case "enrollment":
      return {
        icon: BookOpen,
        bg: "bg-teal-50 text-teal-600 border-teal-200/70",
      };
    case "announcement":
      return {
        icon: Megaphone,
        bg: "bg-purple-50 text-purple-600 border-purple-200/70",
      };
    default:
      return {
        icon: Info,
        bg: "bg-slate-100 text-slate-600 border-slate-200/70",
      };
  }
}

export default function NotificationBell({ role, accent = "blue" }: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?limit=25", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // ignore transient poll failures
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000);
    const onFocus = () => fetchNotifications();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      fetchNotifications().finally(() => setLoading(false));
    }
  };

  const markAsRead = async (id: string) => {
    try {
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.unreadCount === "number") {
          setUnreadCount(data.unreadCount);
        }
      }
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
    } catch {
      // ignore
    }
  };

  const handleClearRead = async () => {
    try {
      setNotifications((prev) => prev.filter((n) => !n.isRead));
      await fetch("/api/notifications?clearRead=true", { method: "DELETE" });
    } catch {
      // ignore
    }
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      await markAsRead(item._id);
    }
    setOpen(false);
    if (item.link) {
      const resolvedLink =
        role === "trainer" && item.link.startsWith("/admin/")
          ? item.link.replace("/admin/", "/trainer/")
          : item.link;
      router.push(resolvedLink);
    }
  };

  const buttonRingClass =
    accent === "purple"
      ? "hover:bg-purple-50 hover:text-purple-700"
      : accent === "teal"
      ? "hover:bg-teal-50 hover:text-teal-700"
      : "hover:bg-blue-50 hover:text-blue-700";

  const hasRead = notifications.some((n) => n.isRead);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        title="Notifications"
        className={`relative p-2 rounded-xl border border-slate-200/80 bg-white text-slate-600 transition-colors cursor-pointer shadow-2xs ${buttonRingClass}`}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs ring-2 ring-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-12 w-[calc(100vw-24px)] sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              {hasRead && (
                <button
                  type="button"
                  onClick={handleClearRead}
                  title="Clear read notifications"
                  className="text-slate-400 hover:text-rose-600 p-1 rounded-md hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {loading && notifications.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-10 px-6 text-center space-y-1.5">
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Bell className="w-5 h-5" />
                </div>
                <p className="text-xs font-semibold text-slate-700">All caught up!</p>
                <p className="text-[11px] text-slate-400">
                  No notifications yet. Important fee, course & certificate updates will appear here.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const style = getTypeStyle(item.type);
                const Icon = style.icon;
                return (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                      item.isRead ? "bg-white hover:bg-slate-50" : "bg-blue-50/40 hover:bg-blue-50/70"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${style.bg}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-xs leading-snug ${
                            item.isRead ? "font-semibold text-slate-700" : "font-bold text-slate-900"
                          }`}
                        >
                          {item.title}
                        </p>
                        {!item.isRead && (
                          <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-1" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2">
                        {item.message}
                      </p>
                      <div className="flex items-center gap-2 pt-0.5 text-[10px] text-slate-400 font-medium">
                        <span>{formatTimeAgo(item.createdAt)}</span>
                        {item.createdBy && item.createdBy !== "System" && (
                          <span>• {item.createdBy}</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Admin Quick Footer */}
          {role === "admin" && (
            <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">Notice Board</span>
              <Link
                href="/admin/notifications"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Announcement</span>
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
