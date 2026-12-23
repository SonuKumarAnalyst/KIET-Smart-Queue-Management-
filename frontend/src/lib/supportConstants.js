export const REQUEST_STATUS_META = {
  open: { label: "Open", tone: "info" },
  "in-progress": { label: "In Progress", tone: "warning" },
  "visit-required": { label: "Visit Required", tone: "danger" },
  resolved: { label: "Resolved", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
};

export const CATEGORY_LABELS = {
  "term-registration": "Term Registration",
  "college-email": "College Email",
  erp: "ERP",
  documents: "Documents",
  other: "Other",
};

export const ALLOWED_NEXT_STATUSES = {
  open: ["open", "in-progress", "visit-required", "resolved", "closed"],
  "in-progress": ["in-progress", "visit-required", "resolved", "closed"],
  "visit-required": ["visit-required", "in-progress", "resolved", "closed"],
  resolved: ["resolved", "in-progress", "closed"],
  closed: [],
};
