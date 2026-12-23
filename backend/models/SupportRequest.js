import mongoose from "mongoose";

const responseEntrySchema = new mongoose.Schema(
  {
    staff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    staffName: {
      type: String,
      trim: true,
      default: "Department Staff",
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    statusAtResponse: {
      type: String,
      enum: ["open", "in-progress", "resolved", "visit-required", "closed"],
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const activityEntrySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["created", "status_changed", "response_added", "transferred"],
      required: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    actorName: {
      type: String,
      trim: true,
      default: "System",
    },
    actorRole: {
      type: String,
      enum: ["student", "staff", "admin", "system"],
      default: "system",
    },
    fromStatus: {
      type: String,
      default: null,
    },
    toStatus: {
      type: String,
      default: null,
    },
    fromDepartmentName: {
      type: String,
      trim: true,
      default: null,
    },
    toDepartmentName: {
      type: String,
      trim: true,
      default: null,
    },
    fromServiceName: {
      type: String,
      trim: true,
      default: null,
    },
    toServiceName: {
      type: String,
      trim: true,
      default: null,
    },
    transferReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const transferHistoryEntrySchema = new mongoose.Schema(
  {
    fromDepartment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    fromDepartmentName: {
      type: String,
      trim: true,
      required: true,
    },
    toDepartment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    toDepartmentName: {
      type: String,
      trim: true,
      required: true,
    },
    fromServiceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    fromServiceName: {
      type: String,
      trim: true,
      default: "",
    },
    toServiceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    toServiceName: {
      type: String,
      trim: true,
      default: "",
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    transferredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    transferredByName: {
      type: String,
      trim: true,
      default: "Department Staff",
    },
    transferredByRole: {
      type: String,
      enum: ["staff", "admin"],
      default: "staff",
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const verificationHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    actorName: {
      type: String,
      trim: true,
      default: "Department Staff",
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const submittedDocumentSchema = new mongoose.Schema(
  {
    requirementId: {
      type: String,
      trim: true,
      default: "",
    },
    documentName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    mandatory: {
      type: Boolean,
      default: false,
    },
    requiresVerification: {
      type: Boolean,
      default: true,
    },
    storageKey: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    mimeType: {
      type: String,
      required: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    verifiedByName: {
      type: String,
      trim: true,
      default: "",
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    verificationHistory: {
      type: [verificationHistoryEntrySchema],
      default: [],
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const supportRequestSchema = new mongoose.Schema(
  {
    referenceId: {
      type: String,
      trim: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    serviceName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    category: {
      type: String,
      enum: ["term-registration", "college-email", "erp", "documents", "other"],
      default: "other",
    },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: ["open", "in-progress", "resolved", "visit-required", "closed"],
      default: "open",
    },
    // Preserved for backward compatibility with existing consumers
    staffResponse: { type: String, default: "", maxlength: 2000 },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    respondedAt: { type: Date, default: null },

    // Phase 2: Full chronological response & activity history
    responses: {
      type: [responseEntrySchema],
      default: [],
    },
    activityHistory: {
      type: [activityEntrySchema],
      default: [],
    },
    // Phase 4: Smart Document Readiness submissions
    submittedDocuments: {
      type: [submittedDocumentSchema],
      default: [],
    },
    // Phase 7: Department transfer audit trail
    transferHistory: {
      type: [transferHistoryEntrySchema],
      default: [],
    },
    // Phase 9: Demo Mode isolation markers
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
    demoKey: {
      type: String,
      default: null,
      sparse: true,
    },
    lastActivityAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Sparse unique index keeps legacy records without referenceId valid
supportRequestSchema.index({ referenceId: 1 }, { unique: true, sparse: true });
supportRequestSchema.index({ department: 1, status: 1, lastActivityAt: -1 });
supportRequestSchema.index({ student: 1, lastActivityAt: -1 });
supportRequestSchema.index({ department: 1, category: 1, createdAt: -1 });
supportRequestSchema.index({ createdAt: -1, status: 1 });
supportRequestSchema.index({ department: 1, createdAt: -1 });

export default mongoose.model("SupportRequest", supportRequestSchema);
