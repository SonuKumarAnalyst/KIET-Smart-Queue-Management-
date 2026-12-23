import { ALLOWED_CATEGORIES as SUPPORT_CATEGORIES, sanitizeText } from "./supportUtils.js";
import { resolveEffectiveAvailability } from "./availabilityUtils.js";

export const SERVICE_CATEGORIES = [
  "academic",
  "accounts",
  "it-support",
  "documents",
  "student-welfare",
  "admissions",
  "general",
];

export const ALLOWED_DOCUMENT_FORMATS = ["pdf", "jpg", "jpeg", "png"];

const sanitizeDocumentRequirements = (reqs) => {
  if (!Array.isArray(reqs)) return [];
  return reqs
    .slice(0, 20)
    .map((item) => {
      const name = sanitizeText(item?.name || "", 120);
      if (!name) return null;
      const rawFormats = Array.isArray(item?.acceptedFormats)
        ? item.acceptedFormats
            .map((f) => String(f || "").toLowerCase().trim())
            .filter((f) => ALLOWED_DOCUMENT_FORMATS.includes(f))
        : [];
      const maxSizeRaw = Number(item?.maxSizeMB);
      const maxSizeMB =
        Number.isFinite(maxSizeRaw) && maxSizeRaw >= 1 && maxSizeRaw <= 10
          ? Math.round(maxSizeRaw)
          : 5;
      return {
        ...(item?._id ? { _id: item._id } : {}),
        name,
        description: sanitizeText(item?.description || "", 300),
        mandatory: item?.mandatory !== false,
        allowDigitalUpload: item?.allowDigitalUpload !== false,
        acceptedFormats:
          rawFormats.length > 0 ? [...new Set(rawFormats)] : ["pdf", "jpg", "jpeg", "png"],
        maxSizeMB,
        instructions: sanitizeText(item?.instructions || "", 500),
        requiresVerification: item?.requiresVerification !== false,
      };
    })
    .filter(Boolean);
};

const sanitizeStringArray = (arr, maxItems = 20, maxItemLength = 200) => {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => sanitizeText(String(item || ""), maxItemLength))
    .filter(Boolean)
    .slice(0, maxItems);
};

export const validateServicePayload = (body = {}, { partial = false } = {}) => {
  const errors = [];
  const data = {};

  if (!partial || body.name !== undefined) {
    const name = sanitizeText(body.name, 120);
    if (name.length < 2) {
      errors.push("Service name must be at least 2 characters.");
    } else {
      data.name = name;
    }
  }

  if (body.shortDescription !== undefined) {
    data.shortDescription = sanitizeText(body.shortDescription, 240);
  }

  if (body.detailedDescription !== undefined) {
    data.detailedDescription = sanitizeText(body.detailedDescription, 2000);
  }

  if (body.category !== undefined) {
    if (!SERVICE_CATEGORIES.includes(body.category)) {
      errors.push("Invalid service category.");
    } else {
      data.category = body.category;
    }
  }

  if (body.requiredDocuments !== undefined) {
    data.requiredDocuments = sanitizeStringArray(body.requiredDocuments, 20, 200);
  }

  if (body.documentRequirements !== undefined) {
    const cleanedReqs = sanitizeDocumentRequirements(body.documentRequirements);
    data.documentRequirements = cleanedReqs;
    // Keep legacy requiredDocuments string array synced
    data.requiredDocuments = cleanedReqs.map((r) => r.name);
  }

  if (body.eligibility !== undefined) {
    data.eligibility = sanitizeText(body.eligibility, 500);
  }

  if (body.instructions !== undefined) {
    data.instructions = sanitizeStringArray(body.instructions, 15, 300);
  }

  if (body.estimatedDuration !== undefined) {
    const dur = Number(body.estimatedDuration);
    if (!Number.isFinite(dur) || dur < 1 || dur > 240) {
      errors.push("Estimated duration must be between 1 and 240 minutes.");
    } else {
      data.estimatedDuration = Math.round(dur);
    }
  }

  if (body.location !== undefined) {
    data.location = sanitizeText(body.location, 200);
  }

  if (body.operatingHours !== undefined) {
    data.operatingHours = sanitizeText(body.operatingHours, 160);
  }

  if (body.contactInfo !== undefined) {
    data.contactInfo = sanitizeText(body.contactInfo, 200);
  }

  if (body.isActive !== undefined) {
    data.isActive = Boolean(body.isActive);
  }

  if (body.supportsDigitalRequest !== undefined) {
    data.supportsDigitalRequest = Boolean(body.supportsDigitalRequest);
  }

  if (body.supportCategory !== undefined) {
    if (!SUPPORT_CATEGORIES.includes(body.supportCategory)) {
      errors.push("Invalid support request category.");
    } else {
      data.supportCategory = body.supportCategory;
    }
  }

  if (body.supportsAppointment !== undefined) {
    data.supportsAppointment = Boolean(body.supportsAppointment);
  }

  return { valid: errors.length === 0, errors, data };
};

export const serializeService = (department, service) => {
  const s = typeof service.toObject === "function" ? service.toObject() : { ...service };
  const missingFields = [];
  if (!s.shortDescription && !s.detailedDescription) missingFields.push("description");
  if (!s.location) missingFields.push("location");
  if (!Array.isArray(s.instructions) || s.instructions.length === 0) {
    missingFields.push("instructions");
  }

  const legacyDocNames = Array.isArray(s.requiredDocuments) ? s.requiredDocuments : [];
  let documentRequirements = Array.isArray(s.documentRequirements)
    ? s.documentRequirements
    : [];
  if (documentRequirements.length === 0 && legacyDocNames.length > 0) {
    documentRequirements = legacyDocNames.map((docName, idx) => ({
      _id: `legacy-doc-${s._id}-${idx}`,
      name: docName,
      description: "",
      mandatory: true,
      allowDigitalUpload: s.supportsDigitalRequest !== false,
      acceptedFormats: ["pdf", "jpg", "jpeg", "png"],
      maxSizeMB: 5,
      instructions: "",
      requiresVerification: true,
    }));
  }

  const liveAvailability = resolveEffectiveAvailability(s);
  const schedule = s.schedule
    ? {
        timezone: s.schedule.timezone || liveAvailability.timezone,
        workingDays: Array.isArray(s.schedule.workingDays) ? s.schedule.workingDays : [],
        openTime: s.schedule.openTime || "",
        closeTime: s.schedule.closeTime || "",
        breakStart: s.schedule.breakStart || "",
        breakEnd: s.schedule.breakEnd || "",
      }
    : {
        timezone: liveAvailability.timezone,
        workingDays: [],
        openTime: "",
        closeTime: "",
        breakStart: "",
        breakEnd: "",
      };

  return {
    _id: s._id,
    name: s.name,
    shortDescription: s.shortDescription || "",
    detailedDescription: s.detailedDescription || "",
    category: s.category || "general",
    requiredDocuments:
      documentRequirements.length > 0
        ? documentRequirements.map((d) => d.name)
        : legacyDocNames,
    documentRequirements,
    eligibility: s.eligibility || "",
    instructions: Array.isArray(s.instructions) ? s.instructions : [],
    estimatedDuration: s.estimatedDuration || 5,
    location: s.location || "",
    operatingHours: s.operatingHours || liveAvailability.scheduleSummary || "",
    contactInfo: s.contactInfo || "",
    isActive: s.isActive !== false,
    supportsDigitalRequest: s.supportsDigitalRequest !== false,
    supportCategory: s.supportCategory || "other",
    supportsAppointment: Boolean(s.supportsAppointment),
    liveAvailability,
    schedule,
    department: {
      _id: department._id,
      name: department.name,
      description: department.description || "",
      isActive: department.isActive !== false,
    },
    isIncomplete: missingFields.length > 0,
    missingFields,
    createdAt: s.createdAt || department.createdAt,
    updatedAt: s.updatedAt || department.updatedAt,
  };
};
