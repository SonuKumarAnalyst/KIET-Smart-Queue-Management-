export const SERVICE_CATEGORY_LABELS = {
  academic: "Academic",
  accounts: "Accounts & Fees",
  "it-support": "IT & Digital",
  documents: "Certificates & Docs",
  "student-welfare": "Student Welfare",
  admissions: "Admissions",
  general: "General",
};

export const SERVICE_CATEGORY_OPTIONS = Object.entries(SERVICE_CATEGORY_LABELS).map(
  ([value, label]) => ({ value, label })
);
