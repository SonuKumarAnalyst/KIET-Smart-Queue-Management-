export const AVAILABILITY_META = {
  available: { label: "Available", tone: "success", dot: true, pulse: true },
  busy: { label: "Busy", tone: "warning", dot: true, pulse: true },
  "limited-capacity": { label: "Limited Capacity", tone: "orange", dot: true, pulse: false },
  "temporarily-unavailable": {
    label: "Temporarily Unavailable",
    tone: "danger",
    dot: true,
    pulse: false,
  },
  closed: { label: "Closed", tone: "neutral", dot: false, pulse: false },
  "not-updated": {
    label: "Availability not updated",
    tone: "neutral",
    dot: false,
    pulse: false,
  },
};

export const AVAILABILITY_EDIT_OPTIONS = [
  { value: "available", label: "Available" },
  { value: "busy", label: "Busy" },
  { value: "limited-capacity", label: "Limited Capacity" },
  { value: "temporarily-unavailable", label: "Temporarily Unavailable" },
  { value: "closed", label: "Closed" },
];

export const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];
