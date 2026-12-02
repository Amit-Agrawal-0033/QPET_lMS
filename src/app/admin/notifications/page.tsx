"use client";

import { useState, useEffect } from "react";
import {
  Megaphone,
  Send,
  Users,
  BookOpen,
  UserCog,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Eye,
  Clock,
} from "lucide-react";

interface CourseOption {
  _id: string;
  title: string;
  code: string;
}

interface BroadcastItem {
  _id: string;
  title: string;
  message: string;
  targetGroup: string;
  createdBy: string;
  createdAt: string;
  recipientCount: number;
  readCount: number;
}

const QUICK_TEMPLATES = [
  {
    label: "Holiday Notice",
    title: "Institute Holiday Notice",
    message:
      "Dear Students, please note that classes will remain closed tomorrow on account of a scheduled holiday. Regular sessions will resume the following day.",
  },
  {
    label: "Fee Reminder",
    title: "Monthly Fee / EMI Reminder",
    message:
      "Dear Students, kindly ensure your pending monthly course fee / EMI installment is cleared on time to keep your enrollment and certificate eligibility up to date.",
  },
  {
    label: "Exam / Assessment",
    title: "Upcoming Practical & Theory Assessment",
    message:
      "Dear Students, final course assessments are scheduled this week. Please ensure 100% attendance and carry your student ID / enrollment number.",
  },
  {
    label: "Timing Update",
    title: "Batch Class Timing Update",
    message:
      "Attention Students: Please check with your batch trainer regarding updated practical lab timings effective from Monday.",
  },
];

const TARGET_LABELS: Record<string, string> = {
  all_students: "All Active Students",
  course_students: "Course Specific Students",
  all_trainers: "All Active Trainers",
  everyone: "Everyone (Students & Trainers)",
};

export default function AdminNotificationsPage() {
  const [broadcasts, setBroadcasts] = useState<BroadcastItem[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    targetGroup: "all_students",
    courseId: "",
    title: "",
    message: "",
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setBroadcasts(data.broadcasts || []);
        setCourses(data.courses || []);
      }
    } catch {
      setError("Failed to load announcements.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to send announcement.");
        return;
      }

      setSuccessMsg(data.message || "Announcement sent successfully.");
      setFormData({
        targetGroup: "all_students",
        courseId: "",
        title: "",
        message: "",
      });
      fetchData();
    } catch {
      setError("Network error occurred while sending announcement.");
    } finally {
      setSending(false);
    }
  };

  const handleDeleteBroadcast = async (broadcastId: string) => {
    try {
      const res = await fetch(
        `/api/admin/notifications?broadcastId=${encodeURIComponent(broadcastId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setBroadcasts((prev) => prev.filter((b) => b._id !== broadcastId));
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Notice Board & Announcements
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/80">
              100% Free In-App Broadcast
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Send instant announcements to active students and trainers across the web portal and Android app.
          </p>
        </div>
      </div>

      {/* Feedback Banners */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2 font-medium">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Compose Announcement */}
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5 h-fit">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200/60 flex items-center justify-center text-blue-600">
              <Megaphone className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Compose New Notice</h2>
              <p className="text-[11px] text-slate-500">
                Inactive / dropped students are automatically excluded
              </p>
            </div>
          </div>

          {/* Quick Templates */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Quick Templates</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      title: tpl.title,
                      message: tpl.message,
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200/70 transition-colors cursor-pointer"
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Target Audience *
              </label>
              <select
                value={formData.targetGroup}
                onChange={(e) =>
                  setFormData({ ...formData, targetGroup: e.target.value, courseId: "" })
                }
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all_students">All Active Students</option>
                <option value="course_students">Students in a Specific Course</option>
                <option value="all_trainers">All Active Trainers</option>
                <option value="everyone">Everyone (All Active Students & Trainers)</option>
              </select>
            </div>

            {formData.targetGroup === "course_students" && (
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5">
                  Select Course *
                </label>
                <select
                  value={formData.courseId}
                  onChange={(e) => setFormData({ ...formData, courseId: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Choose Active Course --</option>
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.title} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Notice Title *
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
                placeholder="e.g. Holiday Notice / Exam Schedule"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Message *
              </label>
              <textarea
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                required
                rows={4}
                placeholder="Write clear instructions or notice details for students/trainers..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold text-xs rounded-xl shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? "Sending Broadcast..." : "Send Announcement Now"}</span>
            </button>
          </form>
        </div>

        {/* Right: Broadcast History */}
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Sent Announcements History</h2>
              <p className="text-[11px] text-slate-500">
                Track delivery & read status for recent notices
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
              {broadcasts.length} Sent
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Loading announcement history...
            </div>
          ) : broadcasts.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Megaphone className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-slate-700">No announcements sent yet</p>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                Use the form on the left to broadcast holidays, fee reminders, or batch updates to students.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {broadcasts.map((item) => (
                <div
                  key={item._id}
                  className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xs font-bold text-slate-900">{item.title}</h3>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/80">
                          {item.targetGroup === "all_trainers" ? (
                            <UserCog className="w-3 h-3" />
                          ) : item.targetGroup === "course_students" ? (
                            <BookOpen className="w-3 h-3" />
                          ) : (
                            <Users className="w-3 h-3" />
                          )}
                          <span>{TARGET_LABELS[item.targetGroup] || item.targetGroup}</span>
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{item.message}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteBroadcast(item._id)}
                      title="Delete announcement from recipients"
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 text-[11px] text-slate-500">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {new Date(item.createdAt).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      <span>By {item.createdBy}</span>
                    </div>

                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/70">
                      <Eye className="w-3 h-3" />
                      <span>
                        {item.readCount} / {item.recipientCount} Read
                      </span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
