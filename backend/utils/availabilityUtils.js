import { sanitizeText } from "./supportUtils.js";

export const DEFAULT_CAMPUS_TIMEZONE =
  process.env.CAMPUS_TIMEZONE || "Asia/Kolkata";

export const AVAILABILITY_STATUSES = [
  "available",
  "busy",
  "limited-capacity",
  "temporarily-unavailable",
  "closed",
];

const TIME_RX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const getCurrentTimeInTimezone = (timezone, now = new Date()) => {
  const tz = timezone || DEFAULT_CAMPUS_TIMEZONE;
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const weekdayStr = parts.find((p) => p.type === "weekday")?.value || "Mon";
    const hour = Number(parts.find((p) => p.type === "hour")?.value || 0);
    const minute = Number(parts.find((p) => p.type === "minute")?.value || 0);
    const dayIndex = WEEKDAY_SHORT.indexOf(weekdayStr);
    return {
      dayIndex: dayIndex >= 0 ? dayIndex : now.getDay(),
      minutes: (hour === 24 ? 0 : hour) * 60 + minute,
      timezone: tz,
    };
  } catch {
    return {
      dayIndex: now.getDay(),
      minutes: now.getHours() * 60 + now.getMinutes(),
      timezone: DEFAULT_CAMPUS_TIMEZONE,
    };
  }
};

export const formatScheduleSummary = (schedule) => {
  if (
    !schedule ||
    !Array.isArray(schedule.workingDays) ||
    schedule.workingDays.length === 0 ||
    !schedule.openTime ||
    !schedule.closeTime
  ) {
    return "";
  }
  const days = [...new Set(schedule.workingDays)]
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_SHORT[d])
    .filter(Boolean)
    .join(", ");
  const breakText =
    schedule.breakStart && schedule.breakEnd
      ? ` (Break ${schedule.breakStart}–${schedule.breakEnd})`
      : "";
  return `${days} · ${schedule.openTime}–${schedule.closeTime}${breakText}`;
};

/**
 * Resolves the effective live availability of a service:
 * 1. Active manual staff/admin override (not expired) takes precedence.
 * 2. Otherwise, evaluates configured operational schedule in the service's timezone.
 * 3. Otherwise, returns last explicit status or "not-updated" (never assumes available).
 */
export const resolveEffectiveAvailability = (service, now = new Date()) => {
  const avail = service?.availability || {};
  const sched = service?.schedule || {};

  const hasValidSchedule =
    Array.isArray(sched.workingDays) &&
    sched.workingDays.length > 0 &&
    TIME_RX.test(sched.openTime || "") &&
    TIME_RX.test(sched.closeTime || "");

  const overrideActive =
    Boolean(avail.isManualOverride) &&
    avail.status &&
    avail.status !== "not-updated" &&
    (!avail.overrideExpiresAt || new Date(avail.overrideExpiresAt) > now);

  let status = "not-updated";
  let source = "unconfigured";
  let operationalNote = avail.operationalNote || "";

  if (overrideActive) {
    status = avail.status;
    source = "manual";
  } else if (hasValidSchedule) {
    const { dayIndex, minutes } = getCurrentTimeInTimezone(
      sched.timezone || DEFAULT_CAMPUS_TIMEZONE,
      now
    );
    const openMin = toMinutes(sched.openTime);
    const closeMin = toMinutes(sched.closeTime);

    if (!sched.workingDays.includes(dayIndex) || minutes < openMin || minutes >= closeMin) {
      status = "closed";
      source = "schedule";
      operationalNote = operationalNote || "Outside configured operating hours";
    } else if (
      TIME_RX.test(sched.breakStart || "") &&
      TIME_RX.test(sched.breakEnd || "") &&
      minutes >= toMinutes(sched.breakStart) &&
      minutes < toMinutes(sched.breakEnd)
    ) {
      status = "temporarily-unavailable";
      source = "schedule";
      operationalNote = operationalNote || `Scheduled break (${sched.breakStart}–${sched.breakEnd})`;
    } else {
      status = "available";
      source = "schedule";
    }
  } else if (avail.status && avail.status !== "not-updated" && !avail.isManualOverride) {
    status = avail.status;
    source = "manual";
  }

  return {
    status,
    source,
    isManualOverride: overrideActive,
    overrideExpiresAt: overrideActive ? avail.overrideExpiresAt || null : null,
    operationalNote: overrideActive ? avail.operationalNote || "" : operationalNote,
    expectedReopenAt: overrideActive ? avail.expectedReopenAt || null : null,
    maxCapacity: avail.maxCapacity ?? null,
    lastUpdatedAt: avail.lastUpdatedAt || null,
    scheduleConfigured: hasValidSchedule,
    scheduleSummary: hasValidSchedule ? formatScheduleSummary(sched) : "",
    timezone: sched.timezone || DEFAULT_CAMPUS_TIMEZONE,
  };
};

export const validateAvailabilityUpdate = (body = {}) => {
  const errors = [];
  const status = body.status;
  if (!AVAILABILITY_STATUSES.includes(status)) {
    errors.push(
      `Invalid availability status. Allowed: ${AVAILABILITY_STATUSES.join(", ")}.`
    );
  }

  const operationalNote = sanitizeText(body.operationalNote || "", 300);

  let expectedReopenAt = null;
  if (body.expectedReopenAt) {
    const parsed = new Date(body.expectedReopenAt);
    if (Number.isNaN(parsed.getTime())) {
      errors.push("Invalid expected reopening time.");
    } else {
      expectedReopenAt = parsed;
    }
  }

  let overrideExpiresAt = null;
  if (body.overrideExpiresAt) {
    const parsed = new Date(body.overrideExpiresAt);
    if (Number.isNaN(parsed.getTime())) {
      errors.push("Invalid override expiration time.");
    } else if (parsed <= new Date()) {
      errors.push("Override expiration time must be in the future.");
    } else {
      overrideExpiresAt = parsed;
    }
  }

  let maxCapacity = null;
  if (body.maxCapacity !== undefined && body.maxCapacity !== "" && body.maxCapacity !== null) {
    const num = Number(body.maxCapacity);
    if (!Number.isFinite(num) || num < 1 || num > 500) {
      errors.push("Max capacity must be between 1 and 500.");
    } else {
      maxCapacity = Math.round(num);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    data: {
      status,
      operationalNote,
      expectedReopenAt,
      overrideExpiresAt,
      maxCapacity,
    },
  };
};

export const validateSchedulePayload = (body = {}) => {
  const errors = [];
  const workingDays = Array.isArray(body.workingDays)
    ? [...new Set(body.workingDays.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort(
        (a, b) => a - b
      )
    : [];

  const openTime = String(body.openTime || "").trim();
  const closeTime = String(body.closeTime || "").trim();
  const breakStart = String(body.breakStart || "").trim();
  const breakEnd = String(body.breakEnd || "").trim();
  const timezone = sanitizeText(body.timezone || DEFAULT_CAMPUS_TIMEZONE, 60) || DEFAULT_CAMPUS_TIMEZONE;

  if (workingDays.length > 0 || openTime || closeTime) {
    if (workingDays.length === 0) errors.push("Select at least one working day.");
    if (!TIME_RX.test(openTime)) errors.push("Opening time must be in HH:mm format.");
    if (!TIME_RX.test(closeTime)) errors.push("Closing time must be in HH:mm format.");
    if (TIME_RX.test(openTime) && TIME_RX.test(closeTime) && toMinutes(openTime) >= toMinutes(closeTime)) {
      errors.push("Closing time must be after opening time.");
    }
  }

  if (breakStart || breakEnd) {
    if (!TIME_RX.test(breakStart) || !TIME_RX.test(breakEnd)) {
      errors.push("Break start and end must both be in HH:mm format.");
    } else if (toMinutes(breakStart) >= toMinutes(breakEnd)) {
      errors.push("Break end time must be after break start time.");
    } else if (
      TIME_RX.test(openTime) &&
      TIME_RX.test(closeTime) &&
      (toMinutes(breakStart) < toMinutes(openTime) || toMinutes(breakEnd) > toMinutes(closeTime))
    ) {
      errors.push("Break period must fall within opening and closing hours.");
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    data: {
      workingDays,
      openTime,
      closeTime,
      breakStart,
      breakEnd,
      timezone,
    },
  };
};
