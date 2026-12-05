function formatWhatsAppPhone(mobileNumber?: string): string | null {
  const digits = (mobileNumber || "").replace(/\D/g, "");
  if (!digits) return null;
  return digits.length === 10 ? `91${digits}` : digits;
}

function getPortalOrigin(): string {
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return "https://qpetlms.qgroup.co.in";
}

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
  const phone = formatWhatsAppPhone(params.mobileNumber);
  if (!phone) return null;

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

/**
 * Builds a 100% free WhatsApp Click-to-Chat URL for sharing a fee payment receipt confirmation.
 */
export function buildReceiptShareWhatsAppUrl(params: {
  mobileNumber?: string;
  studentName?: string;
  courseName?: string;
  enrollmentNumber?: string;
  receiptNumber?: string;
  amountPaid: number;
  outstandingBalance?: number;
  paymentMethod?: string;
}): string | null {
  const phone = formatWhatsAppPhone(params.mobileNumber);
  if (!phone) return null;

  const origin = getPortalOrigin();
  const studentName = params.studentName || "Student";
  const courseName = params.courseName || "your course";
  const enrollmentNo = params.enrollmentNumber ? ` (${params.enrollmentNumber})` : "";
  const receiptNo = params.receiptNumber || "N/A";
  const paidAmt = Number(params.amountPaid || 0).toLocaleString("en-IN");
  const balanceLine =
    typeof params.outstandingBalance === "number"
      ? params.outstandingBalance <= 0
        ? "Balance Status: *Fully Settled (₹0 Due)*"
        : `Remaining Balance: *₹${params.outstandingBalance.toLocaleString("en-IN")}*`
      : "";
  const methodLine = params.paymentMethod
    ? `Mode: ${params.paymentMethod.replace("_", " ").toUpperCase()}\n`
    : "";

  const text = `Hello ${studentName},\n\nThank you for your fee payment at *QPET Institute*!\n\n*Receipt No:* ${receiptNo}\n*Course:* ${courseName}${enrollmentNo}\n*Amount Paid:* ₹${paidAmt}\n${methodLine}${balanceLine ? `${balanceLine}\n` : ""}\nYou can download your official PDF receipt anytime from the Student Portal:\n${origin}/login\n\nThank you,\nQPET Administration`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

/**
 * Builds a 100% free WhatsApp Click-to-Chat URL for congratulating and sharing a verified certificate.
 */
export function buildCertificateShareWhatsAppUrl(params: {
  mobileNumber?: string;
  studentName?: string;
  courseName?: string;
  enrollmentNumber?: string;
  certificateNumber: string;
  grade?: string;
}): string | null {
  const phone = formatWhatsAppPhone(params.mobileNumber);
  if (!phone) return null;

  const origin = getPortalOrigin();
  const studentName = params.studentName || "Student";
  const courseName = params.courseName || "your course";
  const enrollmentNo = params.enrollmentNumber ? ` (${params.enrollmentNumber})` : "";
  const verifyUrl = `${origin}/verify-certificate?cert=${encodeURIComponent(
    params.certificateNumber
  )}`;

  const text = `Congratulations ${studentName}! 🎓\n\nYour official completion certificate has been issued by *QPET Institute*.\n\n*Certificate No:* ${params.certificateNumber}\n*Course:* ${courseName}${enrollmentNo}\n${params.grade ? `*Grade:* ${params.grade}\n` : ""}\n*Verify Certificate Online:*\n${verifyUrl}\n\n*Download PDF from Student Portal:*\n${origin}/login\n\nBest wishes for your future,\nQPET Administration`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
