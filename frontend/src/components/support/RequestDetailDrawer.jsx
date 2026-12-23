import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import {
  X,
  Copy,
  Check,
  Clock,
  Building2,
  User,
  MessageSquare,
  GitCommitHorizontal,
  Send,
  Lock,
  ArrowRightLeft,
  Sparkles,
  ListChecks,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../services/api";
import { Button, Badge } from "../ui";
import { EASE_STANDARD } from "../../lib/motion";
import {
  ALLOWED_NEXT_STATUSES,
  CATEGORY_LABELS,
  REQUEST_STATUS_META,
} from "../../lib/supportConstants";
import { getRoutingDestinations } from "../../services/support";
import RequestDocumentsPanel from "./RequestDocumentsPanel";

export default function RequestDetailDrawer({
  request,
  onClose,
  mode = "student",
  onStaffUpdate,
  onTransfer,
  onRequestUpdated,
  updating = false,
}) {
  const [copied, setCopied] = useState(false);
  const [statusOverride, setStatusOverride] = useState({ id: null, value: "" });
  const [reply, setReply] = useState("");
  const [formError, setFormError] = useState("");

  // Phase 7: Request Transfer State (staff/admin)
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [destinations, setDestinations] = useState([]);
  const [loadingDestinations, setLoadingDestinations] = useState(false);
  const [destDeptId, setDestDeptId] = useState("");
  const [destServiceId, setDestServiceId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
  const [transferError, setTransferError] = useState("");
  const [transferring, setTransferring] = useState(false);

  // Feature 3: Staff AI Reply Co-Pilot & Thread Summarizer
  const [aiDrafting, setAiDrafting] = useState(false);
  const [aiSummarizing, setAiSummarizing] = useState(false);
  const [aiSummaryBullets, setAiSummaryBullets] = useState([]);

  const handleStaffAiAssist = async (assistMode) => {
    if (!request?._id) return;
    try {
      if (assistMode === "summary") setAiSummarizing(true);
      else setAiDrafting(true);

      const res = await api.post(
        `/staff/support-requests/${request._id}/ai-assist`,
        { mode: assistMode },
        { timeout: 15000 }
      );
      const data = res?.data;
      if (assistMode === "summary" && Array.isArray(data?.bullets)) {
        setAiSummaryBullets(data.bullets);
      } else if (data?.draftReply) {
        setReply(data.draftReply);
        if (data.suggestedStatus) {
          setStatusOverride({ id: request._id, value: data.suggestedStatus });
        }
        toast.success("AI reply drafted! Review and click Save Update.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "AI Assist unavailable right now.");
    } finally {
      setAiDrafting(false);
      setAiSummarizing(false);
    }
  };

  const nextStatus =
    request && statusOverride.id === request._id
      ? statusOverride.value
      : request?.status || "open";

  useEffect(() => {
    if (!request) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [request, onClose]);

  const handleCopyRef = async () => {
    if (!request?.referenceId) return;
    try {
      await navigator.clipboard.writeText(request.referenceId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts
    }
  };

  const handleSubmitUpdate = async (e) => {
    e.preventDefault();
    if (!request || !onStaffUpdate) return;
    const trimmed = reply.trim();
    const statusChanged = nextStatus !== request.status;
    if (!statusChanged && !trimmed) {
      setFormError("Please enter a response message or choose a new status.");
      return;
    }
    setFormError("");
    await onStaffUpdate(request._id, {
      status: nextStatus,
      staffResponse: trimmed,
    });
    setReply("");
  };

  const handleOpenTransfer = async () => {
    setShowTransferForm(true);
    setConfirmingTransfer(false);
    setTransferError("");
    if (destinations.length === 0) {
      try {
        setLoadingDestinations(true);
        const list = await getRoutingDestinations();
        setDestinations(Array.isArray(list) ? list : []);
      } catch {
        setTransferError("Unable to load destination departments.");
      } finally {
        setLoadingDestinations(false);
      }
    }
  };

  const selectedDestDept = destinations.find((d) => d._id === destDeptId) || null;
  const selectedDestService =
    selectedDestDept?.services?.find((s) => s._id === destServiceId) || null;

  const handleReviewTransfer = (e) => {
    e.preventDefault();
    if (!destDeptId) {
      setTransferError("Please select a destination department.");
      return;
    }
    if (transferReason.trim().length < 5) {
      setTransferError("Please enter a transfer reason (at least 5 characters).");
      return;
    }
    setTransferError("");
    setConfirmingTransfer(true);
  };

  const handleConfirmTransfer = async () => {
    if (!request || !onTransfer) return;
    try {
      setTransferring(true);
      setTransferError("");
      await onTransfer(request._id, {
        destinationDepartmentId: destDeptId,
        destinationServiceId: destServiceId || undefined,
        reason: transferReason.trim(),
      });
      setShowTransferForm(false);
      setConfirmingTransfer(false);
      setDestDeptId("");
      setDestServiceId("");
      setTransferReason("");
    } catch (err) {
      setTransferError(
        err?.response?.data?.message || "Unable to transfer this request."
      );
      setConfirmingTransfer(false);
    } finally {
      setTransferring(false);
    }
  };

  const validTransitions = request
    ? ALLOWED_NEXT_STATUSES[request.status] || []
    : [];
  const statusMeta = request
    ? REQUEST_STATUS_META[request.status] || REQUEST_STATUS_META.open
    : REQUEST_STATUS_META.open;

  return (
    <AnimatePresence>
      {request && (
        <Motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[130] bg-[#02324D]/55 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Service request details"
        >
          <Motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.24, ease: EASE_STANDARD }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl h-full bg-[var(--surface-card)] border-l border-[var(--border-color)] shadow-[var(--shadow-lg)] flex flex-col overflow-hidden"
          >
            {/* TOP HEADER */}
            <div className="px-6 py-4 bg-[#02324D] text-white flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyRef}
                    title="Copy reference ID"
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-white/12 hover:bg-white/20 text-white transition-colors cursor-pointer"
                  >
                    {request.referenceId}
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                  </button>
                  <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                  <Badge tone="orange" className="!bg-[#F36621]/20 !text-orange-200 !border-[#F36621]/40">
                    {CATEGORY_LABELS[request.category] || request.category}
                  </Badge>
                  {request.sla?.label && (
                    <Badge
                      tone={
                        request.sla.state === "breached"
                          ? "danger"
                          : request.sla.state === "at-risk"
                            ? "warning"
                            : "success"
                      }
                    >
                      SLA · {request.sla.label}
                    </Badge>
                  )}
                  <Link
                    to={`/verify/${encodeURIComponent(request.referenceId)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 transition-colors"
                    title="Open verifiable QR completion slip"
                  >
                    <ShieldCheck size={12} /> Official QR Slip
                  </Link>
                </div>
                <h2 className="mt-2 font-display text-lg font-bold text-white leading-snug">
                  {request.subject}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close request details"
                className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            {/* SCROLLABLE BODY */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
              {/* METADATA GRID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-3.5 flex items-center gap-3">
                  <Building2 size={16} className="text-[#F36621] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[var(--text-tertiary)] font-semibold uppercase">
                      Department
                    </p>
                    <p className="font-semibold text-[var(--text-primary)] truncate">
                      {request.department?.name || "Department"}
                    </p>
                  </div>
                </div>

                {mode === "staff" && (
                  <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-3.5 flex items-center gap-3">
                    <User size={16} className="text-[#02324D] dark:text-sky-300 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[var(--text-tertiary)] font-semibold uppercase">
                        Submitted By
                      </p>
                      <p className="font-semibold text-[var(--text-primary)] truncate">
                        {request.student?.fullName || "Student"}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {request.student?.email || ""}
                      </p>
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-3.5 flex items-center gap-3">
                  <Clock size={16} className="text-[var(--text-secondary)] shrink-0" />
                  <div>
                    <p className="text-[var(--text-tertiary)] font-semibold uppercase">
                      Submitted
                    </p>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {new Date(request.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-3.5 flex items-center gap-3">
                  <Clock size={16} className="text-[#F36621] shrink-0" />
                  <div>
                    <p className="text-[var(--text-tertiary)] font-semibold uppercase">
                      Latest Update
                    </p>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {new Date(
                        request.lastActivityAt || request.updatedAt || request.createdAt
                      ).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              {/* DESCRIPTION */}
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                  Request Description
                </h3>
                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-4 text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                  {request.description}
                </div>
              </section>

              {/* DOCUMENTS & VERIFICATION */}
              <RequestDocumentsPanel
                request={request}
                mode={mode}
                onRequestUpdated={onRequestUpdated}
              />

              {/* STAFF RESPONSE HISTORY */}
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-3 flex items-center gap-2">
                  <MessageSquare size={14} className="text-[#F36621]" />
                  Department Responses ({request.responses?.length || 0})
                </h3>
                {request.responses && request.responses.length > 0 ? (
                  <div className="space-y-3">
                    {request.responses.map((resp, idx) => {
                      const respStatus =
                        REQUEST_STATUS_META[resp.statusAtResponse] ||
                        REQUEST_STATUS_META.open;
                      return (
                        <div
                          key={resp._id || idx}
                          className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-[#02324D] text-white text-[11px] font-bold flex items-center justify-center">
                                {(resp.staff?.fullName || resp.staffName || "S")
                                  .charAt(0)
                                  .toUpperCase()}
                              </span>
                              <span className="text-xs font-bold text-[var(--text-primary)]">
                                {resp.staff?.fullName ||
                                  resp.staffName ||
                                  "Department Staff"}
                              </span>
                              <Badge tone={respStatus.tone}>{respStatus.label}</Badge>
                            </div>
                            <span className="text-[11px] text-[var(--text-tertiary)]">
                              {new Date(resp.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                            {resp.message}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[var(--border-color)] p-5 text-center text-xs text-[var(--text-secondary)]">
                    No department responses yet. You will be notified as soon as staff reply.
                  </div>
                )}
              </section>

              {/* STAFF COMPOSER */}
              {mode === "staff" && (
                <section className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-3">
                    Update Status &amp; Add Response
                  </h3>
                  {request.status === "closed" ? (
                    <div className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
                      <Lock size={15} className="shrink-0" />
                      This request is closed and locked from further modifications.
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitUpdate} className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Status
                        </label>
                        <select
                          value={nextStatus}
                          onChange={(e) =>
                            setStatusOverride({ id: request._id, value: e.target.value })
                          }
                          className="cf-input text-sm"
                        >
                          {validTransitions.map((st) => (
                            <option key={st} value={st}>
                              {REQUEST_STATUS_META[st]?.label || st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                            Staff Response / Remark
                          </label>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleStaffAiAssist("summary")}
                              disabled={aiSummarizing || aiDrafting}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--surface-card)] text-[var(--text-primary)] hover:border-[#02324D] transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <ListChecks size={12} className="text-[#02324D] dark:text-sky-300" />
                              {aiSummarizing ? "Summarizing…" : "Summarize Thread"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStaffAiAssist("reply")}
                              disabled={aiDrafting || aiSummarizing}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#F36621]/12 border border-[#F36621]/35 text-[#F36621] hover:bg-[#F36621] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Sparkles size={12} />
                              {aiDrafting ? "Drafting…" : "Draft Reply with AI"}
                            </button>
                          </div>
                        </div>

                        {aiSummaryBullets.length > 0 && (
                          <div className="mb-2.5 rounded-xl border border-[#02324D]/20 dark:border-sky-400/25 bg-[var(--surface-card)] p-3 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-[#02324D] dark:text-sky-300 flex items-center gap-1">
                                <Sparkles size={11} className="text-[#F36621]" />
                                AI Thread Summary
                              </span>
                              <button
                                type="button"
                                onClick={() => setAiSummaryBullets([])}
                                className="text-[10px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
                              >
                                Dismiss
                              </button>
                            </div>
                            <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
                              {aiSummaryBullets.map((b, i) => (
                                <li key={i}>{b}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <textarea
                          rows={4}
                          maxLength={2000}
                          value={reply}
                          onChange={(e) => {
                            setReply(e.target.value);
                            if (formError) setFormError("");
                          }}
                          placeholder="Write clear instructions or resolution notes for the student…"
                          className="cf-input resize-none text-sm"
                        />
                      </div>

                      {formError && (
                        <p className="text-xs font-medium text-[var(--status-danger)]">
                          {formError}
                        </p>
                      )}

                      <div className="flex justify-end">
                        <Button type="submit" variant="primary" loading={updating}>
                          <Send size={14} /> Save Update
                        </Button>
                      </div>
                    </form>
                  )}
                </section>
              )}

              {/* STAFF / ADMIN DEPARTMENT TRANSFER */}
              {(mode === "staff" || mode === "admin") &&
                onTransfer &&
                request.status !== "closed" && (
                  <section className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-1.5">
                          <ArrowRightLeft size={14} className="text-[#F36621]" />
                          Reassign Department
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                          Transfer this request to another department while preserving its reference ID and full history.
                        </p>
                      </div>
                      {!showTransferForm && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={handleOpenTransfer}
                        >
                          Transfer Request
                        </Button>
                      )}
                    </div>

                    {showTransferForm && (
                      <form onSubmit={handleReviewTransfer} className="space-y-3 pt-1">
                        {loadingDestinations ? (
                          <p className="text-xs text-[var(--text-secondary)]">
                            Loading active departments…
                          </p>
                        ) : (
                          <>
                            <div className="grid sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                                  Destination Department{" "}
                                  <span className="text-[var(--status-danger)]">*</span>
                                </label>
                                <select
                                  value={destDeptId}
                                  onChange={(e) => {
                                    setDestDeptId(e.target.value);
                                    setDestServiceId("");
                                    setConfirmingTransfer(false);
                                    if (transferError) setTransferError("");
                                  }}
                                  className="cf-input text-sm"
                                >
                                  <option value="">Select destination department…</option>
                                  {destinations.map((dept) => (
                                    <option key={dept._id} value={dept._id}>
                                      {dept.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                                  Destination Service (Optional)
                                </label>
                                <select
                                  value={destServiceId}
                                  onChange={(e) => {
                                    setDestServiceId(e.target.value);
                                    setConfirmingTransfer(false);
                                  }}
                                  disabled={!selectedDestDept}
                                  className="cf-input text-sm disabled:opacity-60"
                                >
                                  <option value="">General department queue</option>
                                  {(selectedDestDept?.services || []).map((svc) => (
                                    <option key={svc._id} value={svc._id}>
                                      {svc.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                                Transfer Reason{" "}
                                <span className="text-[var(--status-danger)]">*</span>
                              </label>
                              <textarea
                                rows={2}
                                maxLength={500}
                                value={transferReason}
                                onChange={(e) => {
                                  setTransferReason(e.target.value);
                                  setConfirmingTransfer(false);
                                  if (transferError) setTransferError("");
                                }}
                                placeholder="Explain why this request is being transferred to the destination department…"
                                className="cf-input resize-none text-sm"
                              />
                            </div>

                            {transferError && (
                              <p className="text-xs font-medium text-[var(--status-danger)]">
                                {transferError}
                              </p>
                            )}

                            {confirmingTransfer ? (
                              <div className="rounded-xl border border-[#F36621]/40 bg-[var(--surface-card)] p-3.5 space-y-2.5">
                                <p className="text-xs font-semibold text-[var(--text-primary)]">
                                  Confirm Transfer: {request.department?.name || "Current"} →{" "}
                                  <span className="text-[#F36621]">
                                    {selectedDestDept?.name}
                                    {selectedDestService
                                      ? ` (${selectedDestService.name})`
                                      : ""}
                                  </span>
                                </p>
                                <p className="text-xs text-[var(--text-secondary)]">
                                  Reason: &ldquo;{transferReason.trim()}&rdquo;
                                </p>
                                <div className="flex justify-end gap-2">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => setConfirmingTransfer(false)}
                                  >
                                    Back
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="primary"
                                    loading={transferring}
                                    onClick={handleConfirmTransfer}
                                  >
                                    Confirm Transfer
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex justify-end gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setShowTransferForm(false);
                                    setTransferError("");
                                  }}
                                >
                                  Cancel
                                </Button>
                                <Button type="submit" size="sm" variant="primary">
                                  Review Transfer
                                </Button>
                              </div>
                            )}
                          </>
                        )}
                      </form>
                    )}
                  </section>
                )}

              {/* ACTIVITY TIMELINE */}
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-3 flex items-center gap-2">
                  <GitCommitHorizontal size={15} className="text-[#02324D] dark:text-sky-300" />
                  Activity Timeline
                </h3>
                <ol className="relative border-l-2 border-[var(--border-color)] ml-2.5 space-y-4 pl-5">
                  {(request.activityHistory || []).map((ev, idx) => (
                    <li key={ev._id || idx} className="relative">
                      <span
                        className={`absolute -left-[27px] top-1 w-3 h-3 rounded-full border-2 border-[var(--surface-card)] ${
                          ev.type === "created"
                            ? "bg-[#02324D]"
                            : ev.type === "transferred"
                            ? "bg-amber-500"
                            : ev.type === "response_added"
                            ? "bg-[#F36621]"
                            : "bg-emerald-500"
                        }`}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[var(--text-primary)]">
                          {ev.type === "created"
                            ? "Request Submitted"
                            : ev.type === "transferred"
                            ? `Department Transfer: ${ev.fromDepartmentName || "Previous"} → ${ev.toDepartmentName || "Destination"}`
                            : ev.type === "status_changed"
                            ? `Status updated: ${ev.fromStatus || "open"} → ${ev.toStatus}`
                            : "Department Response Added"}
                        </p>
                        <span className="text-[11px] text-[var(--text-tertiary)]">
                          {new Date(ev.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {ev.actorName || "System"} ({ev.actorRole || "system"})
                      </p>
                      {ev.type === "transferred" && (ev.fromServiceName || ev.toServiceName) && (
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                          Service: {ev.fromServiceName || "General"} →{" "}
                          {ev.toServiceName || "General"}
                        </p>
                      )}
                      {ev.type === "transferred" && ev.transferReason ? (
                        <p className="text-xs text-[var(--text-primary)] mt-1 bg-amber-500/8 border border-amber-500/25 rounded-lg px-3 py-2">
                          Reason: {ev.transferReason}
                        </p>
                      ) : (
                        ev.message &&
                        ev.type !== "status_changed" && (
                          <p className="text-xs text-[var(--text-primary)] mt-1 bg-[var(--surface-subtle)] border border-[var(--border-color)] rounded-lg px-3 py-2">
                            {ev.message}
                          </p>
                        )
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          </Motion.aside>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}
