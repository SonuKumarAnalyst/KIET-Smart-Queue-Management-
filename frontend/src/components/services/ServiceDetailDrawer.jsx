import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import {
  X,
  Building2,
  Clock,
  MapPin,
  Phone,
  Calendar,
  FileCheck2,
  CheckCircle2,
  Send,
  Users,
  Info,
  RotateCcw,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { Button, Badge } from "../ui";
import { EASE_STANDARD } from "../../lib/motion";
import { SERVICE_CATEGORY_LABELS } from "../../lib/serviceConstants";
import { AVAILABILITY_META } from "../../lib/availabilityConstants";

const loadSavedChecklist = (serviceId) => {
  if (!serviceId) return [];
  try {
    const raw = localStorage.getItem(`cf_doc_readiness_${serviceId}`);
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function ServiceDetailDrawer({
  service,
  onClose,
  onSubmitRequest,
  onJoinQueue,
  onBookAppointment,
}) {
  const [checklistState, setChecklistState] = useState({ serviceId: null, ids: [] });

  const preparedIds = !service?._id
    ? []
    : checklistState.serviceId === service._id
    ? checklistState.ids
    : loadSavedChecklist(service._id);

  const docRequirements = useMemo(() => {
    if (!service) return [];
    if (Array.isArray(service.documentRequirements) && service.documentRequirements.length > 0) {
      return service.documentRequirements;
    }
    return (service.requiredDocuments || []).map((name, idx) => ({
      _id: `legacy-doc-${service._id}-${idx}`,
      name,
      description: "",
      mandatory: true,
      allowDigitalUpload: service.supportsDigitalRequest !== false,
      acceptedFormats: ["pdf", "jpg", "jpeg", "png"],
      maxSizeMB: 5,
      instructions: "",
      requiresVerification: true,
    }));
  }, [service]);

  useEffect(() => {
    if (!service) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [service, onClose]);

  const persistIds = (serviceId, ids) => {
    setChecklistState({ serviceId, ids });
    try {
      localStorage.setItem(`cf_doc_readiness_${serviceId}`, JSON.stringify(ids));
    } catch {
      // Ignore storage quota errors
    }
  };

  const toggleDoc = (docKey) => {
    if (!service?._id) return;
    const next = preparedIds.includes(docKey)
      ? preparedIds.filter((id) => id !== docKey)
      : [...preparedIds, docKey];
    persistIds(service._id, next);
  };

  const resetChecklist = () => {
    if (!service?._id) return;
    persistIds(service._id, []);
  };

  const readiness = useMemo(() => {
    const total = docRequirements.length;
    if (total === 0) {
      return {
        label: "Ready to Submit",
        tone: "success",
        percent: 100,
        missingMandatory: [],
      };
    }
    const mandatoryDocs = docRequirements.filter((d) => d.mandatory !== false);
    const preparedSet = new Set(preparedIds);
    const preparedCount = docRequirements.filter((d) => preparedSet.has(d._id || d.name)).length;
    const missingMandatory = mandatoryDocs.filter((d) => !preparedSet.has(d._id || d.name));
    const percent = Math.round((preparedCount / total) * 100);

    if (preparedCount === 0) {
      return { label: "Not Started", tone: "neutral", percent: 0, missingMandatory };
    }
    if (missingMandatory.length === 0) {
      return { label: "Ready to Submit", tone: "success", percent, missingMandatory: [] };
    }
    return { label: "In Progress", tone: "warning", percent, missingMandatory };
  }, [docRequirements, preparedIds]);

  const liveAvail = service?.liveAvailability || {};
  const availMeta =
    AVAILABILITY_META[liveAvail.status || "not-updated"] ||
    AVAILABILITY_META["not-updated"];
  const queueBlocked =
    liveAvail.status === "closed" || liveAvail.status === "temporarily-unavailable";

  return (
    <AnimatePresence>
      {service && (
        <Motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[130] bg-[#02324D]/55 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Campus service details"
        >
          <Motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.24, ease: EASE_STANDARD }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl h-full bg-[var(--surface-card)] border-l border-[var(--border-color)] shadow-[var(--shadow-lg)] flex flex-col overflow-hidden"
          >
            {/* HEADER */}
            <div className="px-6 py-5 bg-[#02324D] text-white flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <Badge
                    tone="orange"
                    className="!bg-[#F36621] !text-white !border-transparent"
                  >
                    {SERVICE_CATEGORY_LABELS[service.category] || service.category}
                  </Badge>
                  <Badge
                    tone={availMeta.tone}
                    dot={availMeta.dot}
                    pulse={availMeta.pulse}
                  >
                    {availMeta.label}
                  </Badge>
                  {service.supportsDigitalRequest && (
                    <Badge tone="info">Digital Request</Badge>
                  )}
                </div>
                <h2 className="font-display text-xl font-bold text-white leading-snug">
                  {service.name}
                </h2>
                <p className="mt-1 text-xs text-white/75 flex items-center gap-1.5">
                  <Building2 size={13} />
                  {service.department?.name || "Campus Department"}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close service details"
                className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            {/* BODY */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
              {/* LIVE AVAILABILITY STATUS BANNER */}
              <section className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Live Status:
                    </span>
                    <Badge
                      tone={availMeta.tone}
                      dot={availMeta.dot}
                      pulse={availMeta.pulse}
                    >
                      {availMeta.label}
                    </Badge>
                  </div>
                  {liveAvail.lastUpdatedAt && (
                    <span className="text-[11px] text-[var(--text-tertiary)]">
                      Updated {new Date(liveAvail.lastUpdatedAt).toLocaleString()}
                    </span>
                  )}
                </div>
                {liveAvail.operationalNote && (
                  <p className="text-sm text-[var(--text-primary)]">
                    {liveAvail.operationalNote}
                  </p>
                )}
                {liveAvail.expectedReopenAt && (
                  <p className="text-xs font-semibold text-[#F36621]">
                    Expected reopening:{" "}
                    {new Date(liveAvail.expectedReopenAt).toLocaleString()}
                  </p>
                )}
                {!liveAvail.scheduleConfigured && !service.operatingHours && (
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    Operating schedule has not been configured by the department yet.
                  </p>
                )}
              </section>

              {/* OVERVIEW */}
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                  Overview
                </h3>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {service.detailedDescription ||
                    service.shortDescription ||
                    "Service details have not been added by the department yet."}
                </p>
              </section>

              {/* METADATA GRID */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-3.5 flex items-start gap-3">
                  <MapPin size={16} className="text-[#F36621] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold uppercase text-[var(--text-tertiary)]">
                      Location / Counter
                    </p>
                    <p className="font-semibold text-[var(--text-primary)] mt-0.5">
                      {service.location || "Contact department office"}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-3.5 flex items-start gap-3">
                  <Clock size={16} className="text-[#02324D] dark:text-sky-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold uppercase text-[var(--text-tertiary)]">
                      Est. Processing Time
                    </p>
                    <p className="font-semibold text-[var(--text-primary)] mt-0.5">
                      ~{service.estimatedDuration || 5} minutes
                    </p>
                  </div>
                </div>

                {service.operatingHours && (
                  <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-3.5 flex items-start gap-3">
                    <Calendar size={16} className="text-[var(--text-secondary)] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold uppercase text-[var(--text-tertiary)]">
                        Operating Hours
                      </p>
                      <p className="font-semibold text-[var(--text-primary)] mt-0.5">
                        {service.operatingHours}
                      </p>
                    </div>
                  </div>
                )}

                {service.contactInfo && (
                  <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-3.5 flex items-start gap-3">
                    <Phone size={16} className="text-[var(--text-secondary)] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold uppercase text-[var(--text-tertiary)]">
                        Department Contact
                      </p>
                      <p className="font-semibold text-[var(--text-primary)] mt-0.5">
                        {service.contactInfo}
                      </p>
                    </div>
                  </div>
                )}
              </section>

              {/* ELIGIBILITY */}
              {service.eligibility && (
                <section className="rounded-xl border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-4 flex items-start gap-3">
                  <Info size={16} className="text-[var(--status-info)] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--status-info)]">
                      Eligibility &amp; Prerequisites
                    </p>
                    <p className="text-sm text-[var(--text-primary)] mt-1">
                      {service.eligibility}
                    </p>
                  </div>
                </section>
              )}

              {/* SMART DOCUMENT READINESS SECTION */}
              <section className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileCheck2 size={17} className="text-[#F36621]" />
                    <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                      Document Readiness Checklist
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={readiness.tone}>{readiness.label}</Badge>
                    {preparedIds.length > 0 && (
                      <button
                        type="button"
                        onClick={resetChecklist}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[#F36621] cursor-pointer"
                      >
                        <RotateCcw size={12} /> Reset
                      </button>
                    )}
                  </div>
                </div>

                {docRequirements.length > 0 ? (
                  <>
                    {/* PROGRESS BAR */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
                        <span>
                          {preparedIds.filter((id) =>
                            docRequirements.some((d) => (d._id || d.name) === id)
                          ).length}{" "}
                          of {docRequirements.length} prepared
                        </span>
                        <span>{readiness.percent}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#F36621] transition-all duration-300"
                          style={{ width: `${readiness.percent}%` }}
                        />
                      </div>
                    </div>

                    {readiness.missingMandatory.length > 0 && (
                      <div className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] flex items-start gap-2">
                        <AlertCircle
                          size={14}
                          className="text-[var(--status-warning)] shrink-0 mt-0.5"
                        />
                        <span>
                          <strong>Missing mandatory:</strong>{" "}
                          {readiness.missingMandatory.map((d) => d.name).join(", ")}
                        </span>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {docRequirements.map((doc) => {
                        const key = doc._id || doc.name;
                        const checked = preparedIds.includes(key);
                        return (
                          <label
                            key={key}
                            className={`block rounded-xl border p-3.5 cursor-pointer transition-colors ${
                              checked
                                ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)]"
                                : "border-[var(--border-color)] bg-[var(--surface-card)] hover:bg-[var(--surface-hover)]"
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleDoc(key)}
                                className="accent-[#F36621] w-4 h-4 rounded mt-0.5 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`text-sm font-semibold text-[var(--text-primary)] ${
                                      checked ? "line-through opacity-75" : ""
                                    }`}
                                  >
                                    {doc.name}
                                  </span>
                                  <Badge tone={doc.mandatory !== false ? "danger" : "neutral"}>
                                    {doc.mandatory !== false ? "Mandatory" : "Optional"}
                                  </Badge>
                                  {doc.requiresVerification !== false && (
                                    <Badge tone="navy">
                                      <ShieldCheck size={11} /> Staff Verification
                                    </Badge>
                                  )}
                                </div>

                                {doc.description && (
                                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                                    {doc.description}
                                  </p>
                                )}

                                {doc.instructions && (
                                  <p className="text-xs text-[var(--text-primary)] mt-1.5 bg-[var(--surface-subtle)] rounded-lg px-2.5 py-1.5 border border-[var(--border-color)]">
                                    {doc.instructions}
                                  </p>
                                )}

                                <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[var(--text-tertiary)]">
                                  <span>
                                    {doc.allowDigitalUpload !== false
                                      ? `Digital upload: ${(
                                          doc.acceptedFormats || ["pdf", "jpg", "png"]
                                        )
                                          .join(", ")
                                          .toUpperCase()} (max ${doc.maxSizeMB || 5} MB)`
                                      : "Physical copy required at counter"}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    <p className="text-[11px] text-[var(--text-tertiary)]">
                      Note: Checking items tracks your personal preparation only. Official document
                      verification is completed by department staff after submission.
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">
                    No special documents are configured for this service. Keep your KIET Student ID
                    card ready.
                  </p>
                )}
              </section>

              {/* STEP-BY-STEP INSTRUCTIONS */}
              {service.instructions && service.instructions.length > 0 && (
                <section>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-3 flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-[#02324D] dark:text-sky-300" />
                    Step-by-Step Instructions
                  </h3>
                  <ol className="space-y-3">
                    {service.instructions.map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-3 text-sm text-[var(--text-primary)]"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#02324D] text-white text-xs font-bold">
                          {idx + 1}
                        </span>
                        <span className="pt-0.5 leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {/* IN-PERSON ONLY NOTE */}
              {!service.supportsDigitalRequest && (
                <section className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 text-xs text-[var(--text-primary)]">
                  <p className="font-bold text-[var(--status-warning)]">
                    In-Person Counter Service
                  </p>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    This service requires visiting{" "}
                    <strong>{service.location || service.department?.name}</strong> in person. You
                    can join the department&apos;s digital queue below to save waiting time.
                  </p>
                </section>
              )}
            </div>

            {/* FOOTER ACTIONS */}
            <div className="px-6 py-4 border-t border-[var(--border-color)] bg-[var(--surface-subtle)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              {queueBlocked ? (
                <span className="text-xs font-medium text-[var(--status-danger)]">
                  Queue joins paused while service is {availMeta.label.toLowerCase()}.
                </span>
              ) : (
                <span />
              )}
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                {onJoinQueue && (
                  <Button
                    variant="secondary"
                    disabled={queueBlocked}
                    onClick={() => {
                      onJoinQueue(service);
                      onClose();
                    }}
                  >
                    <Users size={15} /> Join Queue
                  </Button>
                )}
                {service.supportsAppointment && onBookAppointment && (
                  <Button
                    variant="navy"
                    onClick={() => {
                      onBookAppointment(service);
                      onClose();
                    }}
                  >
                    <Calendar size={15} /> Book Appointment
                  </Button>
                )}
                {service.supportsDigitalRequest && onSubmitRequest && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      onSubmitRequest(service);
                      onClose();
                    }}
                  >
                    <Send size={15} /> Submit Service Request
                  </Button>
                )}
              </div>
            </div>
          </Motion.aside>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}
