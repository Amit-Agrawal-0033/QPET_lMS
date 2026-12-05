export interface InstallmentTiming {
  isPaid: boolean;
  isOverdue: boolean;
  isDueSoon: boolean;
  overdueDays: number;
  dueAmount: number;
  displayStatus: string;
}

/**
 * Computes real-time overdue/due-soon status and remaining amount for an installment.
 */
export function getInstallmentTiming(inst: {
  status?: string;
  dueDate: string | Date;
  amount?: number;
  paidAmount?: number;
  enrollmentId?: { enrollmentStatus?: string } | any;
}): InstallmentTiming {
  const isPaid = inst.status === "paid";
  const dueAmount = Math.max(0, (inst.amount || 0) - (inst.paidAmount || 0));
  const enrStatus = inst.enrollmentId?.enrollmentStatus;
  const isStopped = enrStatus === "dropped" || enrStatus === "cancelled";

  if (isPaid || dueAmount <= 0 || isStopped) {
    return {
      isPaid,
      isOverdue: false,
      isDueSoon: false,
      overdueDays: 0,
      dueAmount,
      displayStatus: isPaid ? "paid" : inst.status || "pending",
    };
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dueObj = new Date(inst.dueDate);
  const startOfDueDay = new Date(dueObj.getFullYear(), dueObj.getMonth(), dueObj.getDate()).getTime();

  const diffDays = Math.floor((startOfToday - startOfDueDay) / (1000 * 60 * 60 * 24));
  const isOverdue = diffDays > 0;
  const isDueSoon = !isOverdue && diffDays >= -3; // Due today or within next 3 days

  return {
    isPaid: false,
    isOverdue,
    isDueSoon,
    overdueDays: isOverdue ? diffDays : 0,
    dueAmount,
    displayStatus: isOverdue ? "overdue" : inst.status || "pending",
  };
}
