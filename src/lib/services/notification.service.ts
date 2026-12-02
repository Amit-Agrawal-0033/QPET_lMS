import mongoose from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { Notification, NotificationType } from "@/lib/models/Notification";
import { User } from "@/lib/models/User";
import { StudentProfile } from "@/lib/models/StudentProfile";
import { Enrollment } from "@/lib/models/Enrollment";
import { Installment } from "@/lib/models/Installment";

export interface CreateNotificationInput {
  recipientId: string | mongoose.Types.ObjectId;
  recipientRole: "admin" | "trainer" | "student";
  title: string;
  message: string;
  type?: NotificationType;
  link?: string;
  metadata?: Record<string, any>;
  dedupeKey?: string;
  broadcastId?: string;
  targetGroup?: string;
  createdBy?: string;
}

/**
 * Safely creates a single in-app notification for a specific user.
 * If `dedupeKey` is provided, skips creation if an identical notification already exists for this recipient.
 */
export async function createNotification(input: CreateNotificationInput) {
  try {
    await connectDB();

    if (input.dedupeKey) {
      const existing = await Notification.findOne({
        recipientId: input.recipientId,
        dedupeKey: input.dedupeKey,
      })
        .select("_id")
        .lean();
      if (existing) return null;
    }

    const doc = await Notification.create({
      recipientId: input.recipientId,
      recipientRole: input.recipientRole,
      title: input.title.trim(),
      message: input.message.trim(),
      type: input.type || "system",
      link: input.link,
      metadata: input.metadata,
      dedupeKey: input.dedupeKey,
      broadcastId: input.broadcastId,
      targetGroup: input.targetGroup,
      createdBy: input.createdBy || "System",
      isRead: false,
    });

    return doc;
  } catch (err) {
    console.error("createNotification error:", err);
    return null;
  }
}

/**
 * Notifies an active student resolved via their StudentProfile ID.
 * Automatically skips dropped, inactive, or rejected students.
 */
export async function notifyStudentByProfileId(
  studentProfileId: string | mongoose.Types.ObjectId,
  payload: Omit<CreateNotificationInput, "recipientId" | "recipientRole">
) {
  try {
    await connectDB();

    const profile = await StudentProfile.findById(studentProfileId)
      .select("userId registrationStatus")
      .lean();

    if (!profile) return null;
    if (["dropped", "inactive", "rejected"].includes(profile.registrationStatus)) {
      return null;
    }

    let user = profile.userId
      ? await User.findById(profile.userId).select("_id status role").lean()
      : null;

    if (!user) {
      user = await User.findOne({ studentProfileId: profile._id, role: "student" })
        .select("_id status role")
        .lean();
    }

    if (!user || user.status !== "active") {
      return null;
    }

    return await createNotification({
      ...payload,
      recipientId: user._id,
      recipientRole: "student",
    });
  } catch (err) {
    console.error("notifyStudentByProfileId error:", err);
    return null;
  }
}

/**
 * Notifies all active Admins, plus any active Trainers with the optional `requiredPerm`.
 */
export async function notifyAdminsAndTrainers(
  payload: Omit<CreateNotificationInput, "recipientId" | "recipientRole"> & {
    requiredPerm?: string;
    includeTrainers?: boolean;
  }
) {
  try {
    await connectDB();

    const admins = await User.find({ role: "admin", status: "active" })
      .select("_id")
      .lean();

    const recipients: Array<{ id: mongoose.Types.ObjectId; role: "admin" | "trainer" }> = admins.map(
      (a) => ({ id: a._id as mongoose.Types.ObjectId, role: "admin" })
    );

    if (payload.includeTrainers !== false) {
      const trainers = await User.find({ role: "trainer", status: "active" })
        .select("_id permissions")
        .lean();

      for (const t of trainers) {
        if (!payload.requiredPerm || t.permissions?.[payload.requiredPerm]) {
          recipients.push({ id: t._id as mongoose.Types.ObjectId, role: "trainer" });
        }
      }
    }

    if (recipients.length === 0) return 0;

    const docs = recipients.map((r) => ({
      recipientId: r.id,
      recipientRole: r.role,
      title: payload.title.trim(),
      message: payload.message.trim(),
      type: payload.type || "system",
      link: payload.link,
      metadata: payload.metadata,
      createdBy: payload.createdBy || "System",
      isRead: false,
    }));

    await Notification.insertMany(docs);
    return docs.length;
  } catch (err) {
    console.error("notifyAdminsAndTrainers error:", err);
    return 0;
  }
}

export interface BroadcastAnnouncementInput {
  targetGroup: "all_students" | "course_students" | "all_trainers" | "everyone";
  courseId?: string;
  title: string;
  message: string;
  createdBy: string;
}

/**
 * Broadcasts an announcement/notice to active recipients only.
 * Excludes dropped, inactive, pending, or rejected accounts automatically.
 */
export async function broadcastAnnouncement(input: BroadcastAnnouncementInput) {
  await connectDB();

  const broadcastId = `BRD-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const recipientMap = new Map<string, "admin" | "trainer" | "student">();

  // Helper to collect active students
  const addStudents = async (courseId?: string) => {
    let profileIds: mongoose.Types.ObjectId[] = [];

    if (courseId) {
      const activeEnrollments = await Enrollment.find({
        courseId,
        enrollmentStatus: "active",
      })
        .select("studentId")
        .lean();
      profileIds = activeEnrollments.map((e) => e.studentId as mongoose.Types.ObjectId);
    } else {
      const approvedProfiles = await StudentProfile.find({
        registrationStatus: "approved",
      })
        .select("_id")
        .lean();
      profileIds = approvedProfiles.map((p) => p._id as mongoose.Types.ObjectId);
    }

    if (profileIds.length === 0) return;

    // Ensure profile itself is approved (in case course_students had a dropped profile edge case)
    const activeProfiles = await StudentProfile.find({
      _id: { $in: profileIds },
      registrationStatus: "approved",
    })
      .select("_id userId")
      .lean();

    const activeProfileIds = activeProfiles.map((p) => p._id);
    if (activeProfileIds.length === 0) return;

    const activeStudentUsers = await User.find({
      role: "student",
      status: "active",
      studentProfileId: { $in: activeProfileIds },
    })
      .select("_id")
      .lean();

    for (const u of activeStudentUsers) {
      recipientMap.set(u._id.toString(), "student");
    }
  };

  const addTrainers = async () => {
    const trainers = await User.find({ role: "trainer", status: "active" })
      .select("_id")
      .lean();
    for (const t of trainers) {
      recipientMap.set(t._id.toString(), "trainer");
    }
  };

  if (input.targetGroup === "all_students") {
    await addStudents();
  } else if (input.targetGroup === "course_students") {
    if (!input.courseId) {
      throw new Error("Please select a course for course-specific announcements.");
    }
    await addStudents(input.courseId);
  } else if (input.targetGroup === "all_trainers") {
    await addTrainers();
  } else if (input.targetGroup === "everyone") {
    await addStudents();
    await addTrainers();
  }

  if (recipientMap.size === 0) {
    throw new Error("No active recipients found for the selected target group.");
  }

  const docs = Array.from(recipientMap.entries()).map(([userId, role]) => ({
    recipientId: new mongoose.Types.ObjectId(userId),
    recipientRole: role,
    title: input.title.trim(),
    message: input.message.trim(),
    type: "announcement" as NotificationType,
    link: role === "student" ? "/student/dashboard" : "/trainer/dashboard",
    broadcastId,
    targetGroup: input.targetGroup,
    metadata: input.courseId ? { courseId: input.courseId } : undefined,
    createdBy: input.createdBy,
    isRead: false,
  }));

  await Notification.insertMany(docs);

  return {
    broadcastId,
    recipientCount: docs.length,
  };
}

/**
 * Zero-cost automated EMI / overdue installment reminder check.
 * Runs safely and uses `dedupeKey` so reminders never duplicate.
 */
export async function syncDueInstallmentNotifications(params: {
  userId: string;
  role: "admin" | "trainer" | "student";
  studentProfileId?: string;
  permissions?: Record<string, boolean | undefined>;
}) {
  try {
    await connectDB();

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const threeDaysFromNow = new Date(startOfToday);
    threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
    threeDaysFromNow.setHours(23, 59, 59, 999);

    if (params.role === "student" && params.studentProfileId) {
      // Only check installments for ACTIVE enrollments (ignore dropped/cancelled/completed)
      const activeEnrollments = await Enrollment.find({
        studentId: params.studentProfileId,
        enrollmentStatus: "active",
      })
        .select("_id courseNameSnapshot enrollmentNumber")
        .lean();

      if (activeEnrollments.length === 0) return;

      const enrollmentMap = new Map(
        activeEnrollments.map((e) => [e._id.toString(), e])
      );

      const dueInstallments = await Installment.find({
        studentId: params.studentProfileId,
        enrollmentId: { $in: activeEnrollments.map((e) => e._id) },
        status: { $in: ["pending", "partially_paid", "overdue"] },
        dueDate: { $lte: threeDaysFromNow },
      }).lean();

      const weekBucket = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));

      for (const inst of dueInstallments) {
        const enr = enrollmentMap.get(inst.enrollmentId.toString());
        if (!enr) continue;

        const remaining = Math.max(0, (inst.amount || 0) - (inst.paidAmount || 0));
        if (remaining <= 0) continue;

        const dueDateObj = new Date(inst.dueDate);
        const isOverdue = dueDateObj < startOfToday;
        const dueDateFormatted = dueDateObj.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });

        const dedupeKey = isOverdue
          ? `emi_overdue_${inst._id}_${weekBucket}`
          : `emi_upcoming_${inst._id}`;

        await createNotification({
          recipientId: params.userId,
          recipientRole: "student",
          title: isOverdue
            ? `EMI #${inst.installmentNumber} Overdue`
            : `Upcoming EMI #${inst.installmentNumber} Due`,
          message: isOverdue
            ? `Installment #${inst.installmentNumber} of ₹${remaining.toLocaleString("en-IN")} for ${enr.courseNameSnapshot} (${enr.enrollmentNumber}) was due on ${dueDateFormatted}. Please clear your dues soon.`
            : `Reminder: Installment #${inst.installmentNumber} of ₹${remaining.toLocaleString("en-IN")} for ${enr.courseNameSnapshot} (${enr.enrollmentNumber}) is due on ${dueDateFormatted}.`,
          type: "emi",
          link: "/student/fees",
          metadata: {
            installmentId: inst._id.toString(),
            enrollmentId: enr._id.toString(),
            enrollmentNumber: enr.enrollmentNumber,
            amountDue: remaining,
            dueDate: inst.dueDate,
            isOverdue,
          },
          dedupeKey,
          createdBy: "Fee Reminder System",
        });
      }
      return;
    }

    // For Admin or Trainer with viewFees permission: 1 daily overdue EMI summary if any active enrollment has overdue EMI
    if (
      params.role === "admin" ||
      (params.role === "trainer" && params.permissions?.viewFees)
    ) {
      const todayKey = now.toISOString().slice(0, 10);
      const dedupeKey = `staff_overdue_summary_${todayKey}`;

      const alreadySent = await Notification.findOne({
        recipientId: params.userId,
        dedupeKey,
      })
        .select("_id")
        .lean();
      if (alreadySent) return;

      const activeEnrollments = await Enrollment.find({
        enrollmentStatus: "active",
        outstandingBalance: { $gt: 0 },
      })
        .select("_id")
        .lean();

      if (activeEnrollments.length === 0) return;

      const overdueCount = await Installment.countDocuments({
        enrollmentId: { $in: activeEnrollments.map((e) => e._id) },
        status: { $in: ["pending", "partially_paid", "overdue"] },
        dueDate: { $lt: startOfToday },
      });

      if (overdueCount > 0) {
        await createNotification({
          recipientId: params.userId,
          recipientRole: params.role,
          title: `${overdueCount} Overdue EMI ${overdueCount === 1 ? "Installment" : "Installments"}`,
          message: `There ${overdueCount === 1 ? "is" : "are"} ${overdueCount} overdue EMI ${
            overdueCount === 1 ? "installment" : "installments"
          } for active enrollments today. Open Fees & Payments to send a quick WhatsApp reminder or record payment.`,
          type: "emi",
          link: params.role === "trainer" ? "/trainer/fees" : "/admin/fees",
          metadata: { overdueCount },
          dedupeKey,
          createdBy: "Fee Reminder System",
        });
      }
    }
  } catch (err) {
    console.error("syncDueInstallmentNotifications error:", err);
  }
}
