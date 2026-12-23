import test from "node:test";
import assert from "node:assert/strict";
import Counter from "../models/Counter.js";
import {
  ALLOWED_CATEGORIES,
  ALLOWED_STATUSES,
  generateRequestReferenceId,
  isValidStatusTransition,
  sanitizeText,
  serializeSupportRequest,
  validateCreateRequestInput,
} from "../utils/supportUtils.js";

test("validateCreateRequestInput accepts valid payload and trims/sanitizes input", () => {
  const result = validateCreateRequestInput({
    departmentId: "507f1f77bcf86cd799439011",
    category: "erp",
    subject: "  ERP login locked\u0000  ",
    description: "  Unable to sign in to student ERP after password reset.  ",
  });

  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
  assert.equal(result.data.subject, "ERP login locked");
  assert.equal(result.data.category, "erp");
});

test("validateCreateRequestInput rejects missing/invalid fields", () => {
  const result = validateCreateRequestInput({
    departmentId: "",
    category: "unknown-cat",
    subject: "Hi",
    description: "Short",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.length >= 4);
});

test("sanitizeText strips control characters and respects maxLength", () => {
  const cleaned = sanitizeText("  Hello\u0007World  ", 5);
  assert.equal(cleaned, "Hello");
});

test("status transition validation enforces valid transitions and locks closed requests", () => {
  assert.equal(isValidStatusTransition("open", "in-progress"), true);
  assert.equal(isValidStatusTransition("open", "visit-required"), true);
  assert.equal(isValidStatusTransition("in-progress", "resolved"), true);
  assert.equal(isValidStatusTransition("visit-required", "resolved"), true);
  assert.equal(isValidStatusTransition("resolved", "closed"), true);
  assert.equal(isValidStatusTransition("resolved", "in-progress"), true);

  // Invalid transitions
  assert.equal(isValidStatusTransition("closed", "open"), false);
  assert.equal(isValidStatusTransition("closed", "in-progress"), false);
  assert.equal(isValidStatusTransition("closed", "closed"), false);
  assert.equal(isValidStatusTransition("resolved", "open"), false);
  assert.equal(isValidStatusTransition("resolved", "visit-required"), false);
  assert.equal(isValidStatusTransition("in-progress", "open"), false);
  assert.equal(isValidStatusTransition("open", "invalid"), false);
});

test("serializeSupportRequest preserves backward compatibility for legacy records", () => {
  const legacyDoc = {
    _id: "65f1a2b3c4d5e6f7a8b9c0d1",
    student: { _id: "65f1a2b3c4d5e6f7a8b9c001", fullName: "Aarav Sharma" },
    department: { _id: "65f1a2b3c4d5e6f7a8b9c002", name: "Registrar" },
    category: "documents",
    subject: "Bonafide certificate request",
    description: "Need bonafide certificate for scholarship application.",
    status: "resolved",
    staffResponse: "Certificate is ready for pickup at Counter 2.",
    resolvedBy: { _id: "65f1a2b3c4d5e6f7a8b9c003", fullName: "Meera Staff" },
    respondedAt: new Date("2026-01-10T10:30:00Z"),
    createdAt: new Date("2026-01-10T09:00:00Z"),
    updatedAt: new Date("2026-01-10T10:30:00Z"),
  };

  const serialized = serializeSupportRequest(legacyDoc);

  assert.equal(serialized.referenceId, "CF-LEGACY-B9C0D1");
  assert.equal(serialized.responses.length, 1);
  assert.equal(serialized.responses[0].staffName, "Meera Staff");
  assert.equal(serialized.responses[0].message, legacyDoc.staffResponse);
  assert.equal(serialized.activityHistory.length, 2);
  assert.equal(serialized.activityHistory[0].type, "created");
  assert.equal(serialized.activityHistory[1].type, "response_added");
  assert.deepEqual(serialized.lastActivityAt, legacyDoc.respondedAt);
});

test("generateRequestReferenceId produces unique sequential IDs under concurrency", async () => {
  let seq = 0;
  const originalFindOneAndUpdate = Counter.findOneAndUpdate;
  Counter.findOneAndUpdate = async () => {
    seq += 1;
    return { _id: "support_request_2026", seq };
  };

  try {
    const ids = await Promise.all(
      Array.from({ length: 25 }, () => generateRequestReferenceId(2026))
    );
    const unique = new Set(ids);
    assert.equal(unique.size, 25);
    assert.ok(ids.every((id) => /^CF-2026-\d{6}$/.test(id)));
    assert.equal(ids[0], "CF-2026-000001");
    assert.equal(ids[24], "CF-2026-000025");
  } finally {
    Counter.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test("allowed enums preserve all Phase 0/1 categories and statuses", () => {
  assert.deepEqual(ALLOWED_CATEGORIES, [
    "term-registration",
    "college-email",
    "erp",
    "documents",
    "other",
  ]);
  assert.deepEqual(ALLOWED_STATUSES, [
    "open",
    "in-progress",
    "resolved",
    "visit-required",
    "closed",
  ]);
});
