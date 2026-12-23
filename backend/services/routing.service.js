import Department from "../models/Department.js";
import { serializeService } from "../utils/serviceUtils.js";
import { sanitizeText } from "../utils/supportUtils.js";
import { getDemoScopeFilter } from "../utils/demoMode.js";

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "need", "help",
  "please", "want", "would", "could", "should", "about", "into", "your", "their",
  "there", "where", "which", "what", "when", "will", "been", "being", "issue",
  "problem", "request", "query", "department", "service", "campus", "kiet", "student",
]);

// Domain synonym groups for transparent deterministic keyword expansion
const SYNONYM_GROUPS = [
  ["fee", "fees", "tuition", "payment", "receipt", "challan", "refund", "dues", "accounts", "finance"],
  ["exam", "examination", "marksheet", "result", "grade", "revaluation", "backpaper", "admit", "hallticket"],
  ["erp", "login", "password", "portal", "account", "locked", "credentials", "email", "wifi", "network", "it"],
  ["registration", "register", "enrollment", "enrol", "term", "semester", "subject", "course", "hold", "registrar"],
  ["document", "documents", "certificate", "bonafide", "transcript", "migration", "character", "tc", "noc", "attestation"],
  ["id", "idcard", "card", "smartcard", "duplicate", "lost"],
  ["scholarship", "loan", "education", "financial", "aid"],
  ["hostel", "mess", "room", "warden", "allotment"],
  ["library", "book", "books", "fine", "issue", "return"],
  ["placement", "internship", "training", "tpo", "career", "resume"],
];

const SYNONYM_LOOKUP = new Map();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    SYNONYM_LOOKUP.set(term, group);
  }
}

const tokenize = (text = "") => {
  const raw = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return Array.from(new Set(raw));
};

const expandTokens = (tokens) => {
  const expanded = new Set(tokens);
  for (const token of tokens) {
    const group = SYNONYM_LOOKUP.get(token);
    if (group) {
      for (const syn of group) expanded.add(syn);
    }
  }
  return Array.from(expanded);
};

const AVAILABILITY_SIGNAL = {
  available: { bonus: 2, note: "currently available" },
  busy: { bonus: 0.5, note: "currently busy" },
  "limited-capacity": { bonus: 0.5, note: "operating at limited capacity" },
  "not-updated": { bonus: 0, note: "availability not updated" },
  "temporarily-unavailable": { bonus: -1.5, note: "temporarily unavailable" },
  closed: { bonus: -2, note: "currently closed" },
};

/**
 * Pure, deterministic, explainable routing recommendation engine.
 * Evaluates only active departments and active services passed from MongoDB.
 */
export const recommendDepartmentRouting = ({
  subject = "",
  description = "",
  category = "other",
  departments = [],
}) => {
  const cleanSubject = sanitizeText(subject, 120);
  const cleanDescription = sanitizeText(description, 2000);
  const fullText = `${cleanSubject} ${cleanDescription}`.trim();
  const lowerText = fullText.toLowerCase();

  const directTokens = tokenize(fullText);
  const expandedTokens = expandTokens(directTokens);
  const hasMeaningfulCategory = Boolean(category && category !== "other");

  if (directTokens.length === 0 && !hasMeaningfulCategory) {
    return {
      confidence: "low",
      lowConfidence: true,
      message: "Enter a subject or description so CampusFlow can recommend the right department.",
      recommended: null,
      alternatives: [],
    };
  }

  const candidates = [];

  for (const dept of departments) {
    if (dept.isActive === false) continue;

    const deptId = dept._id ? dept._id.toString() : String(dept.id || "");
    const deptName = dept.name || "Department";
    const deptDesc = dept.description || "";
    const deptNameLower = deptName.toLowerCase();
    const deptTokens = tokenize(`${deptName} ${deptDesc}`);

    // Department-level baseline match
    let deptBaseScore = 0;
    const deptReasons = [];

    if (deptNameLower.length >= 3 && lowerText.includes(deptNameLower)) {
      deptBaseScore += 12;
      deptReasons.push(`directly mentions ${deptName}`);
    }

    const directDeptOverlap = directTokens.filter((t) => deptTokens.includes(t));
    if (directDeptOverlap.length > 0) {
      deptBaseScore += Math.min(8, directDeptOverlap.length * 3);
      deptReasons.push(`matches ${deptName} scope (${directDeptOverlap.slice(0, 3).join(", ")})`);
    } else {
      const synDeptOverlap = expandedTokens.filter((t) => deptTokens.includes(t));
      if (synDeptOverlap.length > 0) {
        deptBaseScore += Math.min(5, synDeptOverlap.length * 2);
        deptReasons.push(`relates to ${deptName} responsibilities`);
      }
    }

    const activeServices = (dept.services || []).filter((s) => s.isActive !== false);

    if (activeServices.length === 0) {
      if (deptBaseScore > 0) {
        candidates.push({
          score: deptBaseScore,
          departmentId: deptId,
          departmentName: deptName,
          departmentDescription: deptDesc,
          serviceId: null,
          serviceName: null,
          serviceCategory: null,
          shortDescription: deptDesc || `Submit your request directly to ${deptName}.`,
          supportCategory: hasMeaningfulCategory ? category : "other",
          supportsDigitalRequest: true,
          liveAvailability: {
            status: "not-updated",
            operationalNote: "",
            expectedReopenAt: null,
            scheduleConfigured: false,
            scheduleSummary: "",
            lastUpdatedAt: null,
          },
          reasons: deptReasons,
        });
      }
      continue;
    }

    let bestServiceScoreForDept = -Infinity;

    for (const rawSvc of activeServices) {
      const svc = typeof rawSvc.toObject === "function" || rawSvc._id
        ? serializeService(dept, rawSvc)
        : rawSvc;

      const svcId = svc._id ? svc._id.toString() : String(svc.id || "");
      const svcName = svc.name || "";
      const svcNameLower = svcName.toLowerCase();
      const svcCorpus = [
        svcName,
        svc.category || "",
        svc.shortDescription || "",
        svc.detailedDescription || "",
        ...(svc.requiredDocuments || []),
        ...(svc.instructions || []),
      ]
        .join(" ")
        .toLowerCase();
      const svcTokens = tokenize(svcCorpus);

      let score = deptBaseScore;
      const reasons = [...deptReasons];

      // Priority 1: Exact service name or support category match
      if (svcNameLower.length >= 3 && lowerText.includes(svcNameLower)) {
        score += 18;
        reasons.unshift(`exact match for "${svcName}"`);
      }

      if (hasMeaningfulCategory && svc.supportCategory === category) {
        score += 10;
        reasons.push(`supports the selected "${category}" request category`);
      }

      // Priority 2: Direct keyword overlap with service metadata
      const directSvcHits = directTokens.filter((t) => svcTokens.includes(t));
      if (directSvcHits.length > 0) {
        score += Math.min(14, directSvcHits.length * 4);
        reasons.push(`matches keywords (${directSvcHits.slice(0, 3).join(", ")})`);
      }

      // Priority 3: Synonym / contextual overlap
      const synOnlyHits = expandedTokens.filter(
        (t) => !directTokens.includes(t) && svcTokens.includes(t)
      );
      if (synOnlyHits.length > 0) {
        score += Math.min(8, synOnlyHits.length * 2.5);
        if (directSvcHits.length === 0) {
          reasons.push(`contextually matches "${svcName}"`);
        }
      }

      // Priority 5: Availability signal (light tie-breaker, never hides a true match)
      const availStatus = svc.liveAvailability?.status || "not-updated";
      const availSignal = AVAILABILITY_SIGNAL[availStatus] || AVAILABILITY_SIGNAL["not-updated"];
      if (score > 0) {
        score += availSignal.bonus;
      }

      if (score > bestServiceScoreForDept) {
        bestServiceScoreForDept = score;
      }

      if (score >= 3) {
        candidates.push({
          score,
          departmentId: deptId,
          departmentName: deptName,
          departmentDescription: deptDesc,
          serviceId: svcId,
          serviceName: svcName,
          serviceCategory: svc.category || "General",
          shortDescription: svc.shortDescription || deptDesc || "",
          supportCategory: svc.supportCategory || "other",
          supportsDigitalRequest: svc.supportsDigitalRequest !== false,
          liveAvailability: svc.liveAvailability || {
            status: "not-updated",
            operationalNote: "",
            expectedReopenAt: null,
            scheduleConfigured: false,
            scheduleSummary: "",
            lastUpdatedAt: null,
          },
          reasons,
        });
      }
    }

    // Also include department-only fallback if department matched well even if individual services didn't
    if (deptBaseScore >= 6 && bestServiceScoreForDept < deptBaseScore) {
      candidates.push({
        score: deptBaseScore,
        departmentId: deptId,
        departmentName: deptName,
        departmentDescription: deptDesc,
        serviceId: null,
        serviceName: null,
        serviceCategory: null,
        shortDescription: deptDesc || `Submit your request directly to ${deptName}.`,
        supportCategory: hasMeaningfulCategory ? category : "other",
        supportsDigitalRequest: true,
        liveAvailability: {
          status: "not-updated",
          operationalNote: "",
          expectedReopenAt: null,
          scheduleConfigured: false,
          scheduleSummary: "",
          lastUpdatedAt: null,
        },
        reasons: deptReasons,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  // Deduplicate by (departmentId, serviceId) keeping highest score
  const seen = new Set();
  const unique = [];
  for (const c of candidates) {
    const key = `${c.departmentId}:${c.serviceId || "dept"}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(c);
  }

  if (unique.length === 0 || unique[0].score < 8) {
    const partialAlternatives = unique.slice(0, 3).map(formatPublicCandidate("low"));
    return {
      confidence: "low",
      lowConfidence: true,
      message:
        "We could not confidently determine the best department from your description. Please choose a department manually.",
      recommended: null,
      alternatives: partialAlternatives,
    };
  }

  const top = unique[0];
  const runnerUp = unique[1];
  const confidence =
    top.score >= 16 && (!runnerUp || top.score - runnerUp.score >= 3)
      ? "high"
      : "medium";

  // Pick up to 3 alternatives (preferring distinct departments or distinct services)
  const alternatives = unique.slice(1, 4).map((item) =>
    formatPublicCandidate(item.score >= 14 ? "medium" : "low")(item)
  );

  return {
    confidence,
    lowConfidence: false,
    message:
      confidence === "high"
        ? `Strong match found in ${top.departmentName}.`
        : `Suggested match in ${top.departmentName} — please verify before submitting.`,
    recommended: formatPublicCandidate(confidence)(top),
    alternatives,
  };
};

const formatPublicCandidate = (confidence) => (c) => {
  const uniqueReasons = Array.from(new Set(c.reasons)).slice(0, 2);
  const availNote =
    AVAILABILITY_SIGNAL[c.liveAvailability?.status || "not-updated"]?.note ||
    "availability not updated";
  const reasonText =
    uniqueReasons.length > 0
      ? `Recommended because your request ${uniqueReasons.join(" and ")}`
      : `Matched with ${c.departmentName}`;

  return {
    departmentId: c.departmentId,
    departmentName: c.departmentName,
    departmentDescription: c.departmentDescription,
    serviceId: c.serviceId,
    serviceName: c.serviceName,
    serviceCategory: c.serviceCategory,
    shortDescription: c.shortDescription,
    supportCategory: c.supportCategory,
    supportsDigitalRequest: c.supportsDigitalRequest,
    liveAvailability: c.liveAvailability,
    confidence,
    explanation: `${reasonText} (${availNote}).`,
  };
};

/**
 * Fetches active departments from MongoDB and computes a routing recommendation.
 */
export const getRoutingRecommendationFromDB = async ({
  subject = "",
  description = "",
  category = "other",
  isDemo = false,
}) => {
  const departments = await Department.find({
    isActive: true,
    ...getDemoScopeFilter(isDemo),
  })
    .select("_id name description isActive services createdAt updatedAt")
    .sort({ name: 1 });

  return recommendDepartmentRouting({
    subject,
    description,
    category,
    departments,
  });
};
