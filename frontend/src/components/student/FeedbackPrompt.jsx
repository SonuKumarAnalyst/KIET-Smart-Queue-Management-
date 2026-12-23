import { useState, useEffect } from "react";
import { socket } from "../../services/socket";
import { Star, CheckCircle2 } from "lucide-react";
import api from "../../services/api";
import { Modal, Button } from "../ui";

const QUICK_OPTIONS = [
  "Fast Service",
  "Friendly Staff",
  "Organized Process",
  "Clear Guidance",
  "Professional",
];

const FeedbackPrompt = () => {
  const [ticketData, setTicketData] = useState(null);
  const [comment, setComment] = useState("");
  const [options, setOptions] = useState([]);
  const [rating, setRating] = useState(5);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onPrompt = (data) => {
      setTicketData(data);
      setOptions([]);
      setComment("");
      setRating(5);
      setSubmitted(false);
      setLoading(false);
      setError("");
    };
    socket.on("show_feedback_prompt", onPrompt);
    return () => socket.off("show_feedback_prompt", onPrompt);
  }, []);

  const handleToggleOption = (opt) => {
    setOptions((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
    );
  };

  const handleSubmit = async () => {
    if (!ticketData?.ticketId || options.length === 0 || loading) return;
    try {
      setLoading(true);
      setError("");
      await api.post("/student/feedback", {
        ticketId: ticketData.ticketId,
        options,
        comment,
        rating,
      });
      setSubmitted(true);
      setTimeout(() => setTicketData(null), 1800);
    } catch (err) {
      setError(err.response?.data?.message || "Could not submit feedback. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={Boolean(ticketData)}
      onClose={() => setTicketData(null)}
      title={submitted ? undefined : "Rate your campus service"}
      description={
        submitted || !ticketData
          ? undefined
          : `Ticket #${ticketData.ticketNumber} at ${ticketData.departmentName} has been completed.`
      }
      maxWidth="max-w-md"
    >
      {!submitted ? (
        <div className="space-y-5">
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Overall Experience
            </p>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} out of 5`}
                  className={`p-1 transition-transform hover:scale-110 cursor-pointer ${
                    rating >= star ? "text-[#F36621]" : "text-[var(--border-strong)]"
                  }`}
                >
                  <Star size={28} fill={rating >= star ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
              Select at least one highlight <span className="text-[var(--status-danger)]">*</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_OPTIONS.map((opt) => {
                const selected = options.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleToggleOption(opt)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      selected
                        ? "bg-[#F36621] border-[#F36621] text-white"
                        : "bg-[var(--surface-subtle)] border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Additional comment (optional)
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, 200))}
              placeholder="Share any details to help us improve…"
              rows={3}
              className="cf-input resize-none text-sm"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] px-3 py-2 text-xs font-medium text-[var(--status-danger)]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={() => setTicketData(null)}>
              Skip
            </Button>
            <Button
              variant="primary"
              onClick={handleSubmit}
              loading={loading}
              disabled={options.length === 0}
            >
              Submit Feedback
            </Button>
          </div>
        </div>
      ) : (
        <div className="py-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[var(--status-success-bg)] text-[var(--status-success)] flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 size={28} />
          </div>
          <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Thank you for your feedback
          </h3>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Your input helps KIET CampusFlow improve service delivery.
          </p>
        </div>
      )}
    </Modal>
  );
};

export default FeedbackPrompt;
