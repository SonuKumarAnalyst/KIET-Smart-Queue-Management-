import { useState } from "react";
import { Modal, Button } from "../ui";

const OPTIONS = [
  "Staff was helpful",
  "Issue was resolved clearly",
  "Waiting time was reasonable",
  "Communication could be improved",
  "Process took longer than expected",
];

export default function FeedbackModal({ ticketId, onSubmit, onClose }) {
  const [selected, setSelected] = useState([]);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const toggleOption = (opt) => {
    setSelected((prev) =>
      prev.includes(opt) ? prev.filter((o) => o !== opt) : [...prev, opt]
    );
  };

  const handleSubmit = async () => {
    if (selected.length === 0) {
      setError("Please select at least one option.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      await onSubmit({ ticketId, options: selected, comment });
    } catch {
      setError("Failed to submit feedback. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={Boolean(ticketId)}
      onClose={onClose}
      title="Service Feedback"
      description="Feedback is reviewed by KIET administration to improve campus service quality."
    >
      <div className="space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          How was your experience? <span className="text-[var(--status-danger)]">*</span>
        </p>

        <div className="space-y-2">
          {OPTIONS.map((opt) => (
            <label
              key={opt}
              className="flex items-center gap-3 cursor-pointer px-3.5 py-2.5 rounded-xl border border-[var(--border-color)] hover:bg-[var(--surface-hover)] transition-colors text-sm text-[var(--text-primary)]"
            >
              <input
                type="checkbox"
                checked={selected.includes(opt)}
                onChange={() => toggleOption(opt)}
                className="accent-[#F36621] w-4 h-4 rounded"
              />
              <span>{opt}</span>
            </label>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
            Additional comments (optional)
          </label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value.slice(0, 200))}
            rows={3}
            placeholder="Share any additional details…"
            className="cf-input resize-none text-sm"
          />
          <p className="text-xs text-[var(--text-tertiary)] mt-1 text-right">
            {comment.length} / 200
          </p>
        </div>

        {error && (
          <p className="rounded-xl bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] px-3 py-2 text-xs font-medium text-[var(--status-danger)]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            loading={loading}
            disabled={selected.length === 0}
          >
            Submit Feedback
          </Button>
        </div>
      </div>
    </Modal>
  );
}
