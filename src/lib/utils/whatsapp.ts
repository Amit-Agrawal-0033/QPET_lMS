const ORGANIZATION_NAME = "QPLUS EDUCATION & TRAINING PRIVATE LIMITED";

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

  const origin = getPortalOrigin();
  const studentName = params.studentName || "Student";
  const courseName = params.courseName || "Your Enrolled Course";
  const formattedAmt = Number(params.outstandingBalance || 0).toLocaleString("en-IN");

  const lines: string[] = [
    `*${ORGANIZATION_NAME}*`,
    `_Official Fee Reminder Notice_`,
    `────────────────────────`,
    ``,
    `Dear *${studentName}*,`,
    ``,
    `This is a gentle reminder from *${ORGANIZATION_NAME}* regarding your pending course fee.`,
    ``,
    `▪ *Course:* ${courseName}`,
  ];

  if (params.enrollmentNumber) {
    lines.push(`▪ *Enrollment No:* \`${params.enrollmentNumber}\``);
  }

  if (params.installmentNumber && params.dueDate) {
    const dueFormatted = new Date(params.dueDate).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    lines.push(`▪ *Installment:* EMI #${params.installmentNumber} (Due: ${dueFormatted})`);
  }

  lines.push(`▪ *Amount Due:* *₹${formattedAmt}*`);
  lines.push(``);
  lines.push(`Kindly clear your dues at your earliest convenience to keep your academic records updated.`);
  lines.push(``);
  lines.push(`────────────────────────`);
  lines.push(`🔗 *Student Portal:*`);
  lines.push(`${origin}/login`);
  lines.push(``);
  lines.push(`_Warm Regards,_`);
  lines.push(`*${ORGANIZATION_NAME}*`);

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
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
  const courseName = params.courseName || "Enrolled Course";
  const receiptNo = params.receiptNumber || "N/A";
  const paidAmt = Number(params.amountPaid || 0).toLocaleString("en-IN");

  const lines: string[] = [
    `*${ORGANIZATION_NAME}*`,
    `_Official Fee Receipt Confirmation_`,
    `────────────────────────`,
    ``,
    `Dear *${studentName}*,`,
    ``,
    `Thank you for your fee payment at *${ORGANIZATION_NAME}*.`,
    ``,
    `▪ *Receipt No:* \`${receiptNo}\``,
    `▪ *Course:* ${courseName}`,
  ];

  if (params.enrollmentNumber) {
    lines.push(`▪ *Enrollment No:* \`${params.enrollmentNumber}\``);
  }

  lines.push(`▪ *Amount Paid:* *₹${paidAmt}*`);

  if (params.paymentMethod) {
    lines.push(`▪ *Payment Mode:* ${params.paymentMethod.replace("_", " ").toUpperCase()}`);
  }

  if (typeof params.outstandingBalance === "number") {
    if (params.outstandingBalance <= 0) {
      lines.push(`▪ *Balance Status:* ✅ *Fully Settled (₹0 Due)*`);
    } else {
      lines.push(
        `▪ *Remaining Balance:* *₹${params.outstandingBalance.toLocaleString("en-IN")}*`
      );
    }
  }

  lines.push(``);
  lines.push(`────────────────────────`);
  lines.push(`📥 *Download Official PDF Receipt:*`);
  lines.push(`${origin}/login`);
  lines.push(``);
  lines.push(`_Warm Regards,_`);
  lines.push(`*${ORGANIZATION_NAME}*`);

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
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
  const courseName = params.courseName || "Enrolled Course";
  const verifyUrl = `${origin}/verify-certificate?cert=${encodeURIComponent(
    params.certificateNumber
  )}`;

  const lines: string[] = [
    `*${ORGANIZATION_NAME}*`,
    `_Official Course Completion Certificate_`,
    `────────────────────────`,
    ``,
    `Dear *${studentName}*,`,
    ``,
    `Congratulations! 🎓 Your official completion certificate has been issued by *${ORGANIZATION_NAME}*.`,
    ``,
    `▪ *Certificate No:* \`${params.certificateNumber}\``,
    `▪ *Course:* ${courseName}`,
  ];

  if (params.enrollmentNumber) {
    lines.push(`▪ *Enrollment No:* \`${params.enrollmentNumber}\``);
  }

  if (params.grade) {
    lines.push(`▪ *Grade Awarded:* *${params.grade}*`);
  }

  lines.push(``);
  lines.push(`────────────────────────`);
  lines.push(`✅ *Verify Certificate Online:*`);
  lines.push(verifyUrl);
  lines.push(``);
  lines.push(`📥 *Download Certificate PDF:*`);
  lines.push(`${origin}/login`);
  lines.push(``);
  lines.push(`_Best wishes for your bright future,_`);
  lines.push(`*${ORGANIZATION_NAME}*`);

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}
