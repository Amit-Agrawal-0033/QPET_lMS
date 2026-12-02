import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { Notification } from "@/lib/models/Notification";
import { Course } from "@/lib/models/Course";
import { broadcastAnnouncement } from "@/lib/services/notification.service";
import { logAudit } from "@/lib/services/audit.service";

export async function GET(req: NextRequest) {
  const { response } = await requireAdmin(req);
  if (response) return response;

  try {
    await connectDB();

    const [broadcasts, courses] = await Promise.all([
      Notification.aggregate([
        { $match: { type: "announcement", broadcastId: { $exists: true, $ne: null } } },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: "$broadcastId",
            title: { $first: "$title" },
            message: { $first: "$message" },
            targetGroup: { $first: "$targetGroup" },
            createdBy: { $first: "$createdBy" },
            createdAt: { $first: "$createdAt" },
            recipientCount: { $sum: 1 },
            readCount: {
              $sum: { $cond: [{ $eq: ["$isRead", true] }, 1, 0] },
            },
          },
        },
        { $sort: { createdAt: -1 } },
        { $limit: 30 },
      ]),
      Course.find({ status: "active" })
        .select("_id title code")
        .sort({ title: 1 })
        .lean(),
    ]);

    return NextResponse.json({
      success: true,
      broadcasts,
      courses,
    });
  } catch (error: any) {
    console.error("GET /api/admin/notifications error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to load announcements." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const { session, response } = await requireAdmin(req);
  if (response) return response;

  try {
    const body = await req.json();
    const { title, message, targetGroup, courseId } = body;

    if (!title?.trim() || !message?.trim()) {
      return NextResponse.json(
        { error: "Announcement title and message are required." },
        { status: 400 }
      );
    }

    if (!["all_students", "course_students", "all_trainers", "everyone"].includes(targetGroup)) {
      return NextResponse.json(
        { error: "Invalid target group selected." },
        { status: 400 }
      );
    }

    const result = await broadcastAnnouncement({
      title,
      message,
      targetGroup,
      courseId,
      createdBy: session.name || "Administrator",
    });

    await logAudit({
      action: "ANNOUNCEMENT_BROADCASTED",
      performedBy: session.name || "Admin",
      performedByRole: "admin",
      targetType: "Notification",
      targetId: result.broadcastId,
      details: {
        title: title.trim(),
        targetGroup,
        courseId: courseId || undefined,
        recipientCount: result.recipientCount,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `Announcement sent to ${result.recipientCount} active recipient${result.recipientCount === 1 ? "" : "s"}.`,
        ...result,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/admin/notifications error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to send announcement." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const { session, response } = await requireAdmin(req);
  if (response) return response;

  try {
    await connectDB();
    const broadcastId = req.nextUrl.searchParams.get("broadcastId");
    if (!broadcastId) {
      return NextResponse.json(
        { error: "broadcastId is required." },
        { status: 400 }
      );
    }

    const delRes = await Notification.deleteMany({ broadcastId });

    await logAudit({
      action: "ANNOUNCEMENT_DELETED",
      performedBy: session.name || "Admin",
      performedByRole: "admin",
      targetType: "Notification",
      targetId: broadcastId,
      details: { deletedCount: delRes.deletedCount },
    });

    return NextResponse.json({
      success: true,
      deletedCount: delRes.deletedCount,
    });
  } catch (error: any) {
    console.error("DELETE /api/admin/notifications error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete announcement." },
      { status: 500 }
    );
  }
}
