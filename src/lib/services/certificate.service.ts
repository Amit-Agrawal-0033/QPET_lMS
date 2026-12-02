import { connectDB } from "../db/mongoose";
import { Certificate, ICertificate } from "../models/Certificate";
import { Enrollment } from "../models/Enrollment";
import { StudentProfile } from "../models/StudentProfile";
import { generateCertificateNumber } from "./enrollment-number.service";
import { logAudit } from "./audit.service";
import { notifyStudentByProfileId } from "./notification.service";
import crypto from "crypto";
import mongoose from "mongoose";

export interface IssueCertificateInput {
  enrollmentId: string;
  customCertificateNumber?: string;
  issueDate?: Date;
  grade?: string;
  performedByUserId?: string;
  performedByUserName?: string;
  performedByUserRole?: "admin" | "trainer";
  adminUserId?: string;
  adminUserName?: string;
  ipAddress?: string;
}

export async function issueCertificate(input: IssueCertificateInput): Promise<ICertificate> {
  await connectDB();

  const {
    enrollmentId,
    customCertificateNumber,
    issueDate,
    grade,
    performedByUserId,
    performedByUserName,
    performedByUserRole,
    adminUserId,
    adminUserName,
    ipAddress,
  } = input;

  const finalUserId = performedByUserId || adminUserId || "";
  const finalUserName = performedByUserName || adminUserName || "QPET Staff";
  const finalUserRole = performedByUserRole || "admin";

  const enrollment = await Enrollment.findById(enrollmentId);
  if (!enrollment) {
    throw new Error("Enrollment not found.");
  }

  // Check if certificate is already issued
  const existingCert = await Certificate.findOne({ enrollmentId: enrollment._id });
  if (existingCert && existingCert.status === "issued") {
    throw new Error(`A certificate (${existingCert.certificateNumber}) is already issued for this enrollment.`);
  }

  const student = await StudentProfile.findById(enrollment.studentId);
  if (!student) {
    throw new Error("Student profile not found.");
  }

  // Determine certificate number
  const certNumber = customCertificateNumber?.trim() || (await generateCertificateNumber());

  // Generate secure verification token
  const verificationToken = crypto.randomBytes(16).toString("hex");

  const certificate = new Certificate({
    certificateNumber: certNumber,
    enrollmentId: enrollment._id,
    studentId: student._id,
    studentName: student.fullName,
    enrollmentNumber: enrollment.enrollmentNumber,
    courseName: enrollment.courseNameSnapshot,
    courseDuration:
      enrollment.durationSnapshot ||
      (enrollment.durationUnitSnapshot === "days"
        ? `${enrollment.durationValueSnapshot || enrollment.durationMonthsSnapshot} Days`
        : `${enrollment.durationMonthsSnapshot || 1} ${
            (enrollment.durationMonthsSnapshot || 1) === 1 ? "Month" : "Months"
          }`),
    issueDate: issueDate || new Date(),
    status: "issued",
    grade: grade?.trim() || "A",
    issuedByAdminId: new mongoose.Types.ObjectId(finalUserId),
    issuedByAdminName: `${finalUserName} (${finalUserRole.toUpperCase()})`,
    verificationToken,
  });

  await certificate.save();

  // Update enrollment status
  enrollment.certificateStatus = "issued";
  await enrollment.save();

  // Comprehensive audit log
  await logAudit({
    action: "CERTIFICATE_GENERATED",
    performedBy: `${finalUserName} (ID: ${finalUserId})`,
    performedByRole: finalUserRole,
    targetType: "Certificate",
    targetId: certificate._id.toString(),
    details: {
      certificateNumber: certNumber,
      generatorName: finalUserName,
      generatorId: finalUserId,
      generatorRole: finalUserRole,
      studentId: student._id.toString(),
      studentName: student.fullName,
      studentMobile: student.mobileNumber,
      enrollmentNumber: enrollment.enrollmentNumber,
      courseName: enrollment.courseNameSnapshot,
      courseDuration: certificate.courseDuration,
      grade: certificate.grade,
      generatedAt: certificate.issueDate,
    },
    ipAddress: ipAddress || "system",
  });

  // Notify student about issued certificate
  await notifyStudentByProfileId(student._id as mongoose.Types.ObjectId, {
    title: `Certificate Issued: ${enrollment.courseNameSnapshot}`,
    message: `Congratulations! Your certificate (${certNumber}) for ${enrollment.courseNameSnapshot} (${enrollment.enrollmentNumber}) has been issued and is ready to download.`,
    type: "certificate",
    link: "/student/certificates",
    metadata: {
      certificateId: certificate._id.toString(),
      certificateNumber: certNumber,
      enrollmentId: enrollment._id.toString(),
      enrollmentNumber: enrollment.enrollmentNumber,
    },
    createdBy: finalUserName,
  });

  return certificate;
}

export async function revokeCertificate(
  certificateId: string,
  reason: string,
  adminUserName: string
): Promise<ICertificate> {
  await connectDB();

  const cert = await Certificate.findById(certificateId);
  if (!cert) {
    throw new Error("Certificate not found.");
  }

  cert.status = "revoked";
  cert.revocationReason = reason.trim() || "Revoked by Administrator";
  cert.revokedAt = new Date();
  await cert.save();

  await Enrollment.findByIdAndUpdate(cert.enrollmentId, {
    certificateStatus: "revoked",
  });

  await logAudit({
    action: "CERTIFICATE_REVOKED",
    performedBy: adminUserName,
    targetType: "Certificate",
    targetId: cert._id.toString(),
    details: {
      certificateNumber: cert.certificateNumber,
      reason: cert.revocationReason,
    },
  });

  await notifyStudentByProfileId(cert.studentId as mongoose.Types.ObjectId, {
    title: "Certificate Status Update",
    message: `Your certificate (${cert.certificateNumber}) has been marked as revoked. Reason: ${cert.revocationReason}. Please contact administration for details.`,
    type: "certificate",
    link: "/student/certificates",
    metadata: {
      certificateId: cert._id.toString(),
      certificateNumber: cert.certificateNumber,
    },
    createdBy: adminUserName,
  });

  return cert;
}

export async function verifyCertificateRecord(identifier: string) {
  await connectDB();

  if (!identifier || typeof identifier !== "string") {
    return { status: "invalid" as const };
  }

  const query = identifier.trim();
  const cert = await Certificate.findOne({
    $or: [
      { certificateNumber: { $regex: new RegExp(`^${query}$`, "i") } },
      { verificationToken: query },
    ],
  });

  if (!cert) {
    return { status: "invalid" as const };
  }

  if (cert.status === "revoked") {
    return {
      status: "revoked" as const,
      certificateNumber: cert.certificateNumber,
      studentName: cert.studentName,
      courseName: cert.courseName,
      issueDate: cert.issueDate,
      revocationReason: cert.revocationReason || "Revoked by administration",
      revokedAt: cert.revokedAt,
    };
  }

  // Valid certificate - strictly sanitize returned data (no mobile, email, address, or DOB)
  return {
    status: "valid" as const,
    certificateNumber: cert.certificateNumber,
    studentName: cert.studentName,
    enrollmentNumber: cert.enrollmentNumber,
    courseName: cert.courseName,
    courseDuration: cert.courseDuration,
    issueDate: cert.issueDate,
    grade: cert.grade,
  };
}
