import mongoose from "mongoose";

const documentRequirementSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
    mandatory: {
      type: Boolean,
      default: true,
    },
    allowDigitalUpload: {
      type: Boolean,
      default: true,
    },
    acceptedFormats: {
      type: [String],
      default: ["pdf", "jpg", "jpeg", "png"],
    },
    maxSizeMB: {
      type: Number,
      default: 5,
      min: 1,
      max: 10,
    },
    instructions: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    requiresVerification: {
      type: Boolean,
      default: true,
    },
  },
  { _id: true }
);

const availabilityHistoryEntrySchema = new mongoose.Schema(
  {
    previousStatus: { type: String, default: "not-updated" },
    newStatus: { type: String, required: true },
    operationalNote: { type: String, trim: true, maxlength: 300, default: "" },
    expectedReopenAt: { type: Date, default: null },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    changedByName: { type: String, trim: true, default: "Staff" },
    changedByRole: { type: String, default: "staff" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const serviceSubSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    shortDescription: {
      type: String,
      trim: true,
      maxlength: 240,
      default: "",
    },
    detailedDescription: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
    category: {
      type: String,
      enum: [
        "academic",
        "accounts",
        "it-support",
        "documents",
        "student-welfare",
        "admissions",
        "general",
      ],
      default: "general",
    },
    requiredDocuments: {
      type: [String],
      default: [],
    },
    documentRequirements: {
      type: [documentRequirementSchema],
      default: [],
    },
    eligibility: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    instructions: {
      type: [String],
      default: [],
    },
    // Preserved existing field (minutes)
    estimatedDuration: {
      type: Number,
      default: 5,
      min: 1,
      max: 240,
    },
    location: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },
    operatingHours: {
      type: String,
      trim: true,
      maxlength: 160,
      default: "",
    },
    contactInfo: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    supportsDigitalRequest: {
      type: Boolean,
      default: true,
    },
    supportCategory: {
      type: String,
      enum: ["term-registration", "college-email", "erp", "documents", "other"],
      default: "other",
    },
    supportsAppointment: {
      type: Boolean,
      default: false,
    },
    // Phase 5: Live Service Availability & Operational Schedule
    availability: {
      status: {
        type: String,
        enum: [
          "not-updated",
          "available",
          "busy",
          "limited-capacity",
          "temporarily-unavailable",
          "closed",
        ],
        default: "not-updated",
      },
      isManualOverride: { type: Boolean, default: false },
      overrideExpiresAt: { type: Date, default: null },
      operationalNote: { type: String, trim: true, maxlength: 300, default: "" },
      expectedReopenAt: { type: Date, default: null },
      maxCapacity: { type: Number, min: 1, max: 500, default: null },
      lastUpdatedAt: { type: Date, default: null },
      updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
      updatedByName: { type: String, trim: true, default: "" },
    },
    schedule: {
      timezone: {
        type: String,
        trim: true,
        default: () => process.env.CAMPUS_TIMEZONE || "Asia/Kolkata",
      },
      workingDays: {
        type: [Number], // 0 = Sun ... 6 = Sat; empty = not configured
        default: [],
      },
      openTime: { type: String, trim: true, default: "" }, // "HH:mm"
      closeTime: { type: String, trim: true, default: "" }, // "HH:mm"
      breakStart: { type: String, trim: true, default: "" },
      breakEnd: { type: String, trim: true, default: "" },
    },
    availabilityHistory: {
      type: [availabilityHistoryEntrySchema],
      default: [],
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },

    description: {
      type: String,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    staff: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    // Unified Campus Service Directory entries embedded per department
    services: [serviceSubSchema],

    // Map coordinates (percentages for responsiveness)
    location: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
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
  },
  { timestamps: true }
);

departmentSchema.index({ "services._id": 1 });

const Department = mongoose.model("Department", departmentSchema);

export default Department;
