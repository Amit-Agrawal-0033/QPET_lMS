import mongoose, { Schema, Document, Model } from "mongoose";

export type NotificationType =
  | "registration"
  | "enrollment"
  | "fee"
  | "emi"
  | "certificate"
  | "announcement"
  | "system";

export interface INotification extends Document {
  recipientId: mongoose.Types.ObjectId;
  recipientRole: "admin" | "trainer" | "student";
  title: string;
  message: string;
  type: NotificationType;
  link?: string;
  metadata?: Record<string, any>;
  dedupeKey?: string;
  broadcastId?: string;
  targetGroup?: string;
  isRead: boolean;
  readAt?: Date;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    recipientRole: {
      type: String,
      enum: ["admin", "trainer", "student"],
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["registration", "enrollment", "fee", "emi", "certificate", "announcement", "system"],
      default: "system",
      index: true,
    },
    link: {
      type: String,
      trim: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
    },
    dedupeKey: {
      type: String,
      trim: true,
      sparse: true,
      index: true,
    },
    broadcastId: {
      type: String,
      trim: true,
      sparse: true,
      index: true,
    },
    targetGroup: {
      type: String,
      trim: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
    },
    createdBy: {
      type: String,
      trim: true,
      default: "System",
    },
  },
  { timestamps: true }
);

NotificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index({ recipientId: 1, dedupeKey: 1 }, { sparse: true });

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", NotificationSchema);
