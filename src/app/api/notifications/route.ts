import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { Notification } from "@/lib/models/Notification";
import { syncDueInstallmentNotifications } from "@/lib/services/notification.service";

export async function GET(req: NextRequest) {
  const { session, response } = await requireAuth(req);
  if (response) return response;

  try {
    await connectDB();

    // Auto-check EMI upcoming/overdue reminders (zero-cost, deduplicated)
    await syncDueInstallmentNotifications({
      userId: session.userId,
      role: session.role,
      studentProfileId: session.studentProfileId,
      permissions: session.permissions,
    });

    const searchParams = req.nextUrl.searchParams;
    const limitParam = Number(searchParams.get("limit")) || 25;
    const limit = Math.min(Math.max(limitParam, 1), 100);
    const unreadOnly = searchParams.get("unreadOnly") === "true";

    const filter: Record<string, any> = { recipientId: session.userId };
    if (unreadOnly) {
      filter.isRead = false;
    }

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      Notification.countDocuments({
        recipientId: session.userId,
        isRead: false,
      }),
    ]);

    return NextResponse.json({
      success: true,
      unreadCount,
      notifications,
    });
  } catch (error: any) {
    console.error("GET /api/notifications error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch notifications." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const { session, response } = await requireAuth(req);
  if (response) return response;

  try {
    await connectDB();
    const body = await req.json();
    const { id, markAll } = body;

    if (markAll) {
      await Notification.updateMany(
        { recipientId: session.userId, isRead: false },
        { isRead: true, readAt: new Date() }
      );
    } else if (id) {
      await Notification.findOneAndUpdate(
        { _id: id, recipientId: session.userId },
        { isRead: true, readAt: new Date() }
      );
    } else {
      return NextResponse.json(
        { error: "Provide notification 'id' or 'markAll: true'." },
        { status: 400 }
      );
    }

    const unreadCount = await Notification.countDocuments({
      recipientId: session.userId,
      isRead: false,
    });

    return NextResponse.json({
      success: true,
      unreadCount,
    });
  } catch (error: any) {
    console.error("PATCH /api/notifications error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update notification." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const { session, response } = await requireAuth(req);
  if (response) return response;

  try {
    await connectDB();
    const searchParams = req.nextUrl.searchParams;
    const id = searchParams.get("id");
    const clearRead = searchParams.get("clearRead") === "true";

    if (clearRead) {
      await Notification.deleteMany({ recipientId: session.userId, isRead: true });
    } else if (id) {
      await Notification.deleteOne({ _id: id, recipientId: session.userId });
    } else {
      return NextResponse.json(
        { error: "Provide notification 'id' or 'clearRead=true'." },
        { status: 400 }
      );
    }

    const unreadCount = await Notification.countDocuments({
      recipientId: session.userId,
      isRead: false,
    });

    return NextResponse.json({
      success: true,
      unreadCount,
    });
  } catch (error: any) {
    console.error("DELETE /api/notifications error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete notification." },
      { status: 500 }
    );
  }
}
