import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  HelpCircle,
  Search,
  Send,
  FileText,
  ArrowUpRight,
  MessageSquare,
  Sparkles,
  Compass,
  AlertCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  createSupportRequest,
  getMySupportRequests,
  getSupportRequestById,
  getRoutingRecommendation,
} from "../../services/support";
import api from "../../services/api";
import { socket } from "../../services/socket";
import { Button, Badge, Card, CardHeader, EmptyState } from "../ui";
import RequestDetailDrawer from "../support/RequestDetailDrawer";
import {
  CATEGORY_LABELS,
  REQUEST_STATUS_META,
} from "../../lib/supportConstants";
import { AVAILABILITY_META } from "../../lib/availabilityConstants";

const HELP_TOPICS = [
  {
    id: "term-registration",
    title: "Term registration",
    category: "Academic",
    summary: "Resolve common registration holds before visiting the Registrar.",
    steps: [
      "Open the student ERP and check Registration or Holds.",
      "Clear any pending fee, document, or approval hold shown there.",
      "Select your current term, verify your subjects, and submit registration.",
      "Save the confirmation page or registration number for your records.",
    ],
    checklist: ["Student ID", "Fee clearance", "Previous term result"],
    department: "Registrar",
  },
  {
    id: "college-email",
    title: "College email ID",
    category: "Accounts",
    summary: "Troubleshoot activation, password, and login problems for your college email.",
    steps: [
      "Check your registered personal email and spam folder for the activation message.",
      "Use the college email password-reset option if you cannot sign in.",
      "Try an incognito window and confirm that your student ID is entered correctly.",
      "If the account is still inactive, submit a support request with a screenshot.",
    ],
    checklist: ["Student ID", "Registered phone number", "Error screenshot"],
    department: "IT Helpdesk",
  },
  {
    id: "erp-login",
    title: "ERP login issue",
    category: "ERP",
    summary: "Fix incorrect password, locked account, and blank dashboard problems.",
    steps: [
      "Confirm that Caps Lock is off and enter your student ID without spaces.",
      "Reset your password using the Forgot Password option.",
      "Clear the browser cache or try Chrome in a private window.",
      "Wait 15 minutes if the account is temporarily locked, then try again.",
    ],
    checklist: ["Student ID", "Registered email", "Screenshot of the error"],
    department: "IT Helpdesk",
  },
  {
    id: "documents",
    title: "Certificates and documents",
    category: "Student Services",
    summary: "Check whether a document can be requested online before visiting an office.",
    steps: [
      "Open the ERP student services or certificates section.",
      "Choose the required document and verify your delivery address.",
      "Upload only the documents requested by the form.",
      "Save the request number so you can track its progress.",
    ],
    checklist: ["Student ID", "Application details", "Required supporting document"],
    department: "Registrar",
  },
];

export default function StudentHelpdesk({
  departments,
  onJoinDepartment,
  prefillRequest = null,
  onPrefillConsumed,
}) {
  const [guideQuery, setGuideQuery] = useState("");
  const [expandedId, setExpandedId] = useState(HELP_TOPICS[0].id);
  const [resolvedGuides, setResolvedGuides] = useState([]);

  // Service Requests State
  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [reqSearch, setReqSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deptFilter, setDeptFilter] = useState("all");
  const [selectedRequest, setSelectedRequest] = useState(null);

  // Create Request Form
  const [showRequestForm, setShowRequestForm] = useState(Boolean(prefillRequest));
  const [requestForm, setRequestForm] = useState({
    departmentId: prefillRequest?.departmentId || "",
    serviceId: prefillRequest?.serviceId || "",
    category: prefillRequest?.category || "other",
    subject: prefillRequest?.subject || "",
    description: prefillRequest?.description || "",
  });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Phase 7: Smart Department Routing State
  const [routingResult, setRoutingResult] = useState(null);
  const [routingLoading, setRoutingLoading] = useState(false);
  const [draftingAI, setDraftingAI] = useState(false);
  const [selectedServiceName, setSelectedServiceName] = useState(
    prefillRequest?.serviceName || ""
  );

  const handleDraftWithAI = async () => {
    const raw = `${requestForm.subject} ${requestForm.description}`.trim();
    if (raw.length < 4) {
      toast.error("Type a few words in Subject or Description first so FlowBot AI can draft it.");
      return;
    }
    try {
      setDraftingAI(true);
      const res = await api.post("/chatbot/flowbot-draft", { text: raw }, { timeout: 15000 });
      const draft = res?.data;
      if (draft) {
        setRequestForm((prev) => ({
          ...prev,
          departmentId: draft.departmentId || prev.departmentId,
          serviceId: draft.serviceId || prev.serviceId,
          category: draft.category || prev.category,
          subject: draft.subject || prev.subject,
          description: draft.description || prev.description,
        }));
        if (draft.serviceName) setSelectedServiceName(draft.serviceName);
        toast.success(
          draft.departmentName
            ? `Drafted for ${draft.departmentName}!`
            : "Request drafted cleanly by KIET FlowBot AI!"
        );
      }
    } catch {
      toast.error("Could not polish draft right now. Please try again.");
    } finally {
      setDraftingAI(false);
    }
  };

  useEffect(() => {
    if (!prefillRequest) return;
    onPrefillConsumed?.();
  }, [prefillRequest, onPrefillConsumed]);

  const loadRequests = useCallback(async () => {
    try {
      const data = await getMySupportRequests();
      setRequests(data);
    } catch {
      toast.error("Unable to load your service requests.");
    } finally {
      setLoadingRequests(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    const handleAgentSync = (e) => {
      const syncList = e?.detail?.sync || [];
      if (syncList.includes("requests")) {
        loadRequests();
        if (e?.detail?.createdRequest) {
          setSelectedRequest(e.detail.createdRequest);
        }
      }
    };
    window.addEventListener("campusflow-agent-sync", handleAgentSync);
    return () => window.removeEventListener("campusflow-agent-sync", handleAgentSync);
  }, [loadRequests]);

  useEffect(() => {
    const handleSupportUpdate = async (payload) => {
      await loadRequests();
      if (selectedRequest && payload?.requestId === selectedRequest._id) {
        try {
          setSelectedRequest(await getSupportRequestById(selectedRequest._id));
        } catch {
          // Ignore refresh error
        }
      }
      toast.success(
        payload?.referenceId
          ? `Update on request ${payload.referenceId}`
          : "Your department replied to a service request."
      );
    };

    const handleSupportTransferred = async (payload) => {
      await loadRequests();
      if (selectedRequest && payload?.requestId === selectedRequest._id) {
        try {
          setSelectedRequest(await getSupportRequestById(selectedRequest._id));
        } catch {
          // Ignore refresh error
        }
      }
      toast.success(
        payload?.referenceId && payload?.toDepartmentName
          ? `Request ${payload.referenceId} transferred to ${payload.toDepartmentName}.`
          : "Your service request has been transferred to another department."
      );
    };

    socket.on("support_request_updated", handleSupportUpdate);
    socket.on("support_request_transferred", handleSupportTransferred);
    return () => {
      socket.off("support_request_updated", handleSupportUpdate);
      socket.off("support_request_transferred", handleSupportTransferred);
    };
  }, [loadRequests, selectedRequest]);

  // Debounced smart routing analysis as the student types subject/description
  const runRoutingAnalysis = useCallback(async (payload) => {
    const combinedLen =
      (payload.subject || "").trim().length +
      (payload.description || "").trim().length;
    if (combinedLen < 12 && (!payload.category || payload.category === "other")) {
      setRoutingResult(null);
      return;
    }
    try {
      setRoutingLoading(true);
      const data = await getRoutingRecommendation({
        subject: payload.subject,
        description: payload.description,
        category: payload.category,
      });
      setRoutingResult(data);
    } catch {
      // Fail silently — manual department selection remains available
    } finally {
      setRoutingLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!showRequestForm) return;
    const { subject, description, category } = requestForm;
    const timer = setTimeout(() => {
      runRoutingAnalysis({ subject, description, category });
    }, 500);
    return () => clearTimeout(timer);
  }, [
    showRequestForm,
    requestForm,
    runRoutingAnalysis,
  ]);

  const applyRoutingCandidate = (candidate) => {
    if (!candidate?.departmentId) return;
    setRequestForm((current) => ({
      ...current,
      departmentId: candidate.departmentId,
      serviceId: candidate.serviceId || "",
      category:
        candidate.supportCategory && candidate.supportCategory !== "other"
          ? candidate.supportCategory
          : current.category,
    }));
    setSelectedServiceName(candidate.serviceName || "");
    setFormError("");
    toast.success(
      candidate.serviceName
        ? `Selected ${candidate.departmentName} · ${candidate.serviceName}`
        : `Selected ${candidate.departmentName}`
    );
  };

  const openDetails = async (reqItem) => {
    setSelectedRequest(reqItem);
    try {
      const fresh = await getSupportRequestById(reqItem._id);
      setSelectedRequest(fresh);
    } catch {
      // Keep cached item if detail fetch fails
    }
  };

  const updateRequestField = (event) => {
    const { name, value } = event.target;
    setRequestForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "departmentId" ? { serviceId: "" } : {}),
    }));
    if (name === "departmentId") setSelectedServiceName("");
    if (formError) setFormError("");
  };

  const handleSubmitRequest = async (event) => {
    event.preventDefault();
    if (!requestForm.departmentId) {
      setFormError("Please select an active department.");
      return;
    }
    if (requestForm.subject.trim().length < 3) {
      setFormError("Subject must be at least 3 characters.");
      return;
    }
    if (requestForm.description.trim().length < 10) {
      setFormError("Please provide at least 10 characters in your description.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await createSupportRequest(requestForm);
      await loadRequests();
      setRequestForm({
        departmentId: "",
        serviceId: "",
        category: "other",
        subject: "",
        description: "",
      });
      setSelectedServiceName("");
      setRoutingResult(null);
      setShowRequestForm(false);
      toast.success(
        res?.request?.referenceId
          ? `Request ${res.request.referenceId} submitted successfully.`
          : "Service request submitted successfully."
      );
    } catch (error) {
      const msg = error.response?.data?.message || "Could not submit your request.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const openRequestFor = (departmentName = "") => {
    const department = departments.find((item) =>
      item.name.toLowerCase().includes(departmentName.toLowerCase())
    );
    setRequestForm((current) => ({ ...current, departmentId: department?._id || "" }));
    setFormError("");
    setShowRequestForm(true);
  };

  const filteredRequests = useMemo(() => {
    const q = reqSearch.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (deptFilter !== "all" && r.department?._id !== deptFilter) return false;
      if (!q) return true;
      return (
        (r.referenceId || "").toLowerCase().includes(q) ||
        (r.subject || "").toLowerCase().includes(q) ||
        (r.description || "").toLowerCase().includes(q)
      );
    });
  }, [requests, reqSearch, statusFilter, deptFilter]);

  const visibleTopics = HELP_TOPICS.filter((topic) => {
    const text = `${topic.title} ${topic.category} ${topic.summary}`.toLowerCase();
    return text.includes(guideQuery.toLowerCase().trim());
  });

  const markResolved = (id) => {
    setResolvedGuides((current) => (current.includes(id) ? current : [...current, id]));
  };

  return (
    <div className="space-y-6">
      {/* HERO BANNER */}
      <Card className="p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#F36621] mb-1.5">
              <HelpCircle size={14} /> Service Request Tracking &amp; Self-Service
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
              Submit, track, and resolve campus requests
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Every request receives a unique CampusFlow reference ID (e.g.{" "}
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                CF-2026-000001
              </span>
              ) with live status updates and full response history.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button variant="primary" onClick={() => openRequestFor()}>
              <Send size={15} /> New Service Request
            </Button>
          </div>
        </div>
      </Card>

      {/* CREATE REQUEST FORM */}
      {showRequestForm && (
        <Card className="p-6 border-[#F36621]/40">
          <form onSubmit={handleSubmitRequest} className="space-y-4" noValidate>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Create a Service Request
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Your request will be routed directly to the selected department&apos;s staff workspace.
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setShowRequestForm(false)}>
                Cancel
              </Button>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-2.5 text-xs font-medium text-[var(--status-danger)]"
              >
                {formError}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Department <span className="text-[var(--status-danger)]">*</span>
                </label>
                <select
                  name="departmentId"
                  value={requestForm.departmentId}
                  onChange={updateRequestField}
                  required
                  className="cf-input"
                >
                  <option value="">Select active department…</option>
                  {departments.map((department) => (
                    <option key={department._id} value={department._id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Category
                </label>
                <select
                  name="category"
                  value={requestForm.category}
                  onChange={updateRequestField}
                  className="cf-input"
                >
                  <option value="term-registration">Term Registration</option>
                  <option value="college-email">College Email</option>
                  <option value="erp">ERP</option>
                  <option value="documents">Documents</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Subject <span className="text-[var(--status-danger)]">*</span>
              </label>
              <input
                name="subject"
                value={requestForm.subject}
                onChange={updateRequestField}
                maxLength={120}
                required
                placeholder="e.g. Term registration hold on student ERP"
                className="cf-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Detailed Description <span className="text-[var(--status-danger)]">*</span>
              </label>
              <textarea
                name="description"
                value={requestForm.description}
                onChange={updateRequestField}
                maxLength={2000}
                required
                rows={4}
                placeholder="Explain your issue clearly, including steps already tried and any relevant details…"
                className="cf-input resize-none"
              />
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => runRoutingAnalysis(requestForm)}
                    disabled={routingLoading || draftingAI}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#02324D] dark:text-sky-300 hover:text-[#F36621] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Compass size={13} />
                    {routingLoading ? "Analyzing best department…" : "Suggest Best Department"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDraftWithAI}
                    disabled={draftingAI || routingLoading}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F36621] hover:text-[#DC5414] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles size={13} />
                    {draftingAI ? "Drafting with FlowBot AI…" : "Polish & Draft with FlowBot AI"}
                  </button>
                </div>
                <p className="text-[11px] text-[var(--text-tertiary)]">
                  {requestForm.description.length} / 2000
                </p>
              </div>
            </div>

            {/* PHASE 7: SMART DEPARTMENT ROUTING RECOMMENDATION */}
            {routingResult && (
              <div className="rounded-xl border border-[#02324D]/20 dark:border-sky-400/25 bg-[var(--surface-subtle)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Compass size={15} className="text-[#F36621]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                      Smart Department Routing
                    </span>
                  </div>
                  {routingResult.recommended ? (
                    <Badge
                      tone={
                        routingResult.confidence === "high" ? "success" : "orange"
                      }
                    >
                      {routingResult.confidence === "high"
                        ? "High Confidence Match"
                        : "Suggested Match"}
                    </Badge>
                  ) : (
                    <Badge tone="neutral">Manual Selection Needed</Badge>
                  )}
                </div>

                {routingResult.recommended ? (
                  <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-card)] p-4 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {routingResult.recommended.departmentName}
                          {routingResult.recommended.serviceName
                            ? ` · ${routingResult.recommended.serviceName}`
                            : ""}
                        </p>
                        {routingResult.recommended.shortDescription && (
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                            {routingResult.recommended.shortDescription}
                          </p>
                        )}
                      </div>
                      <Badge
                        tone={
                          (
                            AVAILABILITY_META[
                              routingResult.recommended.liveAvailability?.status
                            ] || AVAILABILITY_META["not-updated"]
                          ).tone
                        }
                      >
                        {
                          (
                            AVAILABILITY_META[
                              routingResult.recommended.liveAvailability?.status
                            ] || AVAILABILITY_META["not-updated"]
                          ).label
                        }
                      </Badge>
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {routingResult.recommended.explanation}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          requestForm.departmentId ===
                          routingResult.recommended.departmentId
                            ? "secondary"
                            : "primary"
                        }
                        onClick={() =>
                          applyRoutingCandidate(routingResult.recommended)
                        }
                      >
                        {requestForm.departmentId ===
                        routingResult.recommended.departmentId
                          ? "Recommendation Selected"
                          : "Use Recommended Department"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
                    <AlertCircle size={15} className="text-amber-500 shrink-0 mt-0.5" />
                    <p>{routingResult.message}</p>
                  </div>
                )}

                {Array.isArray(routingResult.alternatives) &&
                  routingResult.alternatives.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                        Other Relevant Options
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {routingResult.alternatives.map((alt, idx) => (
                          <button
                            key={`${alt.departmentId}-${alt.serviceId || idx}`}
                            type="button"
                            onClick={() => applyRoutingCandidate(alt)}
                            className="text-xs px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--surface-card)] text-[var(--text-primary)] hover:border-[#F36621] hover:text-[#F36621] transition-colors cursor-pointer"
                          >
                            {alt.departmentName}
                            {alt.serviceName ? ` · ${alt.serviceName}` : ""}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            )}

            {/* SUBMISSION CONFIRMATION STRIP */}
            {requestForm.departmentId && (
              <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] px-4 py-2.5 text-xs text-[var(--text-secondary)] flex flex-wrap items-center justify-between gap-2">
                <span>
                  Routing to:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {departments.find((d) => d._id === requestForm.departmentId)?.name ||
                      "Selected Department"}
                  </strong>
                  {selectedServiceName ? ` (${selectedServiceName})` : ""}
                </span>
                <span className="text-[11px] text-[var(--text-tertiary)]">
                  You can change the department manually above before submitting.
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setShowRequestForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={submitting}>
                Submit Request
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* MY SERVICE REQUESTS */}
      <Card className="overflow-hidden">
        <CardHeader
          title={`My Service Requests (${filteredRequests.length})`}
          description="Click any request to view full response history and activity timeline"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-52">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
                />
                <input
                  value={reqSearch}
                  onChange={(e) => setReqSearch(e.target.value)}
                  placeholder="Search ID or subject…"
                  className="cf-input !min-h-9 !py-1.5 !pl-8 text-xs"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="cf-input !w-auto !min-h-9 !py-1.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="open">Open</option>
                <option value="in-progress">In Progress</option>
                <option value="visit-required">Visit Required</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                aria-label="Filter by department"
                className="cf-input !w-auto !min-h-9 !py-1.5 text-xs"
              >
                <option value="all">All Departments</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          }
        />

        {loadingRequests ? (
          <div className="p-8 text-center text-sm text-[var(--text-secondary)]">
            Loading your service requests…
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={FileText}
              title={
                requests.length === 0
                  ? "No service requests submitted yet"
                  : "No requests match your filters"
              }
              description={
                requests.length === 0
                  ? "Submit a request to any active KIET department to track its progress here."
                  : "Try clearing your search query or changing the status/department filter."
              }
              actionLabel={requests.length === 0 ? "Create First Request" : undefined}
              onAction={requests.length === 0 ? () => openRequestFor() : undefined}
              className="!border-0 !shadow-none"
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="cf-table">
              <thead>
                <tr>
                  <th>Reference ID</th>
                  <th>Subject</th>
                  <th>Department</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Updated</th>
                  <th className="text-right">Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.map((reqItem) => {
                  const statusMeta =
                    REQUEST_STATUS_META[reqItem.status] || REQUEST_STATUS_META.open;
                  return (
                    <tr
                      key={reqItem._id}
                      onClick={() => openDetails(reqItem)}
                      className="cursor-pointer"
                    >
                      <td className="font-mono text-xs font-bold text-[#02324D] dark:text-sky-300 whitespace-nowrap">
                        {reqItem.referenceId}
                      </td>
                      <td>
                        <p className="font-semibold text-[var(--text-primary)] max-w-xs truncate">
                          {reqItem.subject}
                        </p>
                        {reqItem.responses?.length > 0 && (
                          <p className="text-[11px] text-[var(--text-secondary)] inline-flex items-center gap-1 mt-0.5">
                            <MessageSquare size={11} className="text-[#F36621]" />
                            {reqItem.responses.length}{" "}
                            {reqItem.responses.length === 1 ? "response" : "responses"}
                          </p>
                        )}
                      </td>
                      <td className="text-xs font-medium">
                        {reqItem.department?.name || "N/A"}
                      </td>
                      <td className="text-xs text-[var(--text-secondary)]">
                        {CATEGORY_LABELS[reqItem.category] || reqItem.category}
                      </td>
                      <td>
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </td>
                      <td className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
                        {new Date(
                          reqItem.lastActivityAt || reqItem.updatedAt || reqItem.createdAt
                        ).toLocaleDateString()}
                      </td>
                      <td className="text-right">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F36621]">
                          Track <ArrowUpRight size={13} />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* GUIDED SELF-SERVICE TROUBLESHOOTING */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Guided Self-Service Articles
          </h3>
          <div className="relative sm:w-64">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
            />
            <input
              value={guideQuery}
              onChange={(event) => setGuideQuery(event.target.value)}
              placeholder="Search help guides…"
              className="cf-input !min-h-9 !py-1.5 !pl-8 text-xs"
            />
          </div>
        </div>

        {visibleTopics.length === 0 ? (
          <EmptyState
            icon={HelpCircle}
            title="No matching help guide"
            description="Try searching for ERP, email, documents, or registration—or submit a new service request."
            actionLabel="New Service Request"
            onAction={() => openRequestFor()}
          />
        ) : (
          <div className="space-y-3">
            {visibleTopics.map((topic) => {
              const isExpanded = expandedId === topic.id;
              return (
                <Card key={topic.id} className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? "" : topic.id)}
                    aria-expanded={isExpanded}
                    className="w-full text-left px-6 py-4 flex items-center justify-between gap-4 hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h4 className="font-display text-base font-bold text-[var(--text-primary)]">
                          {topic.title}
                        </h4>
                        <Badge tone="navy">{topic.category}</Badge>
                      </div>
                      <p className="text-sm text-[var(--text-secondary)] mt-1">
                        {topic.summary}
                      </p>
                    </div>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[var(--border-color)] px-6 py-5 grid lg:grid-cols-[1fr_260px] gap-6 bg-[var(--surface-subtle)]">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-3">
                          Recommended steps
                        </p>
                        <ol className="space-y-3">
                          {topic.steps.map((step, index) => (
                            <li
                              key={step}
                              className="flex gap-3 text-sm text-[var(--text-primary)]"
                            >
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#02324D] text-white text-xs font-bold">
                                {index + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                        <button
                          type="button"
                          onClick={() => markResolved(topic.id)}
                          className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--status-success)] hover:underline cursor-pointer"
                        >
                          <CheckCircle2 size={16} />
                          {resolvedGuides.includes(topic.id)
                            ? "Marked as resolved"
                            : "This solved my problem"}
                        </button>
                      </div>

                      <aside className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-card)] p-4 h-fit">
                        <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2.5">
                          Keep ready
                        </p>
                        <ul className="space-y-1.5 mb-4 text-sm text-[var(--text-primary)]">
                          {topic.checklist.map((item) => (
                            <li key={item}>• {item}</li>
                          ))}
                        </ul>
                        <div className="space-y-2">
                          <Button
                            variant="navy"
                            size="sm"
                            className="w-full"
                            onClick={() => openRequestFor(topic.department)}
                          >
                            Submit Request to {topic.department}
                          </Button>
                          <button
                            type="button"
                            onClick={() => onJoinDepartment(topic.department)}
                            className="w-full py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[#F36621] transition-colors cursor-pointer"
                          >
                            Need to visit? Join queue{" "}
                            <ExternalLink size={12} className="inline ml-0.5" />
                          </button>
                        </div>
                      </aside>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* REQUEST DETAIL DRAWER */}
      <RequestDetailDrawer
        request={selectedRequest}
        onClose={() => setSelectedRequest(null)}
        mode="student"
        onRequestUpdated={(updated) => {
          setSelectedRequest((prev) => ({
            ...updated,
            serviceDocumentRequirements: prev?.serviceDocumentRequirements || [],
          }));
          loadRequests();
        }}
      />
    </div>
  );
}
