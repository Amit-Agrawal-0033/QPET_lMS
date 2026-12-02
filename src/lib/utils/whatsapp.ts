/**
 * Builds a 100% free WhatsApp Click-to-Chat reminder URL for pending course fees / EMI.
 */
export function buildFeeReminderWhatsAppUrl(params: {
  mobileNumber?: string;
  studentName?: string;
  courseName?: string;
  enrollmentNumber?: string;
  outstandingBalance: number;
  installmentNumber?: number;
  dueDate?: string;
}): string | null {
  const digits = (params.mobileNumber || "").replace(/\D/g, "");
  if (!digits) return null;

  const phone = digits.length === 10 ? `91${digits}` : digits;
  const studentName = params.studentName || "Student";
  const courseName = params.courseName || "your course";
  const enrollmentNo = params.enrollmentNumber ? ` (${params.enrollmentNumber})` : "";
  const formattedAmt = Number(params.outstandingBalance || 0).toLocaleString("en-IN");

  const duePart =
    params.installmentNumber && params.dueDate
      ? `Installment #${params.installmentNumber} of ₹${formattedAmt} (due ${new Date(
          params.dueDate
        ).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })})`
      : `an outstanding fee balance of ₹${formattedAmt}`;

  const text = `Hello ${studentName},\n\nThis is a friendly fee reminder from *QPET Institute* regarding ${courseName}${enrollmentNo}.\n\nYou have ${duePart}. Kindly clear the dues at your earliest convenience.\n\nThank you,\nQPET Administration`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
