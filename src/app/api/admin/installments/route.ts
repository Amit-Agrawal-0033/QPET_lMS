import { NextRequest, NextResponse } from "next/server";
import { requireAdminOrTrainer } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { Installment } from "@/lib/models/Installment";
import { getInstallmentTiming } from "@/lib/utils/emi";

export async function GET(req: NextRequest) {
  const { response } = await requireAdminOrTrainer("viewFees");
  if (response) return response;

  try {
    await connectDB();
    const searchParams = req.nextUrl.searchParams;
    const enrollmentId = searchParams.get("enrollmentId");
    const status = searchParams.get("status");
    const includeDropped = searchParams.get("includeDropped") === "true";

    const filter: any = {};
    if (enrollmentId) filter.enrollmentId = enrollmentId;
    if (status) filter.status = status;

    const rawInstallments = await Installment.find(filter)
      .populate("enrollmentId", "enrollmentNumber courseNameSnapshot enrollmentStatus")
      .populate("studentId", "fullName mobileNumber")
      .sort({ dueDate: 1 })
      .lean();

    const installments = rawInstallments
      .filter((inst: any) => {
        if (includeDropped) return true;
        const enrStatus = inst.enrollmentId?.enrollmentStatus;
        return enrStatus !== "dropped" && enrStatus !== "cancelled";
      })
      .map((inst: any) => {
        const timing = getInstallmentTiming(inst);
        return {
          ...inst,
          isOverdue: timing.isOverdue,
          isDueSoon: timing.isDueSoon,
          overdueDays: timing.overdueDays,
          dueAmount: timing.dueAmount,
        };
      });

    return NextResponse.json({ success: true, installments });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch installments." },
      { status: 500 }
    );
  }
}
