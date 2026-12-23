import { useState } from "react";
import {
  FileText,
  Upload,
  Eye,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  deleteRequestDocument,
  openAuthorizedDocument,
  uploadRequestDocument,
  verifyRequestDocument,
} from "../../services/documents";
import { Badge, Button } from "../ui";

const DOC_STATUS_META = {
  pending: { label: "Pending Verification", tone: "warning" },
  verified: { label: "Verified", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};

const formatFileSize = (bytes) => {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function RequestDocumentsPanel({
  request,
  mode = "student",
  onRequestUpdated,
}) {
  const [uploadingKey, setUploadingKey] = useState("");
  const [customDocName, setCustomDocName] = useState("");
  const [rejectingDocId, setRejectingDocId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [verifyingId, setVerifyingId] = useState("");

  const submitted = request?.submittedDocuments || [];
  const requirements = request?.serviceDocumentRequirements || [];

  const missingMandatory = requirements.filter((reqDoc) => {
    if (reqDoc.mandatory === false) return false;
    return !submitted.some(
      (s) =>
        (s.requirementId && s.requirementId === String(reqDoc._id)) ||
        s.documentName.toLowerCase() === reqDoc.name.toLowerCase()
    );
  });

  const handleFileUpload = async (file, { requirementId = "", documentName = "" }) => {
    if (!file || !request?._id) return;
    const key = requirementId || "custom";
    try {
      setUploadingKey(key);
      const res = await uploadRequestDocument(request._id, {
        file,
        requirementId,
        documentName,
      });
      toast.success(res.message || "Document uploaded.");
      setCustomDocName("");
      if (res.request) onRequestUpdated?.(res.request);
    } catch (err) {
      toast.error(err.response?.data?.message || "Document upload failed.");
    } finally {
      setUploadingKey("");
    }
  };

  const handleDelete = async (documentId) => {
    try {
      const res = await deleteRequestDocument(request._id, documentId);
      toast.success("Document removed.");
      if (res.request) onRequestUpdated?.(res.request);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not remove document.");
    }
  };

  const handlePreview = async (documentId) => {
    try {
      await openAuthorizedDocument(request._id, documentId);
    } catch (err) {
      toast.error(err.response?.data?.message || "Unable to open document.");
    }
  };

  const handleVerify = async (documentId, status) => {
    if (status === "rejected" && rejectReason.trim().length < 3) {
      toast.error("Please provide a rejection reason (at least 3 characters).");
      return;
    }
    try {
      setVerifyingId(documentId);
      const res = await verifyRequestDocument(request._id, documentId, {
        status,
        rejectionReason: status === "rejected" ? rejectReason.trim() : "",
      });
      toast.success(`Document marked as ${status}.`);
      setRejectingDocId(null);
      setRejectReason("");
      if (res.request) onRequestUpdated?.(res.request);
    } catch (err) {
      toast.error(err.response?.data?.message || "Verification update failed.");
    } finally {
      setVerifyingId("");
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-2">
          <ShieldCheck size={15} className="text-[#F36621]" />
          Documents &amp; Verification ({submitted.length})
        </h3>
        {request?.serviceName && (
          <Badge tone="navy">{request.serviceName}</Badge>
        )}
      </div>

      {/* MISSING MANDATORY DOCUMENTS WARNING */}
      {missingMandatory.length > 0 && (
        <div className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] flex items-start gap-2">
          <AlertCircle
            size={15}
            className="text-[var(--status-warning)] shrink-0 mt-0.5"
          />
          <span>
            <strong>Missing mandatory documents:</strong>{" "}
            {missingMandatory.map((d) => d.name).join(", ")}
          </span>
        </div>
      )}

      {/* STUDENT UPLOAD SLOTS FOR CONFIGURED SERVICE REQUIREMENTS */}
      {mode === "student" &&
        request?.status !== "closed" &&
        requirements.length > 0 && (
          <div className="space-y-2">
            {requirements
              .filter((r) => r.allowDigitalUpload !== false)
              .map((reqDoc) => {
                const existing = submitted.find(
                  (s) => s.requirementId === String(reqDoc._id)
                );
                const isVerified = existing?.status === "verified";
                const acceptAttr = (reqDoc.acceptedFormats || ["pdf", "jpg", "jpeg", "png"])
                  .map((f) => `.${f}`)
                  .join(",");

                return (
                  <div
                    key={reqDoc._id}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          {reqDoc.name}
                        </span>
                        <Badge tone={reqDoc.mandatory !== false ? "danger" : "neutral"}>
                          {reqDoc.mandatory !== false ? "Mandatory" : "Optional"}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-[var(--text-tertiary)] mt-0.5">
                        Accepted: {(reqDoc.acceptedFormats || ["pdf", "jpg", "png"]).join(", ").toUpperCase()} · Max {reqDoc.maxSizeMB || 5} MB
                      </p>
                    </div>

                    {!isVerified && (
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#02324D] hover:bg-[#0A4668] text-white text-xs font-semibold cursor-pointer shrink-0 transition-colors">
                        <Upload size={13} />
                        {uploadingKey === String(reqDoc._id)
                          ? "Uploading…"
                          : existing
                          ? "Replace File"
                          : "Upload File"}
                        <input
                          type="file"
                          accept={acceptAttr}
                          className="sr-only"
                          disabled={Boolean(uploadingKey)}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              handleFileUpload(file, {
                                requirementId: String(reqDoc._id),
                                documentName: reqDoc.name,
                              });
                            }
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </div>
                );
              })}
          </div>
        )}

      {/* SUBMITTED DOCUMENTS LIST */}
      {submitted.length > 0 ? (
        <div className="space-y-3">
          {submitted.map((doc) => {
            const meta = DOC_STATUS_META[doc.status] || DOC_STATUS_META.pending;
            return (
              <div
                key={doc._id}
                className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-card)] p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <FileText size={16} className="text-[#02324D] dark:text-sky-300 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {doc.documentName}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {doc.originalName} · {formatFileSize(doc.sizeBytes)} ·{" "}
                        {new Date(doc.uploadedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                </div>

                {doc.status === "rejected" && doc.rejectionReason && (
                  <div className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger)]">
                    <strong>Rejection feedback:</strong> {doc.rejectionReason}
                  </div>
                )}

                {doc.verifiedByName && doc.verifiedAt && (
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    Reviewed by <strong>{doc.verifiedByName}</strong> on{" "}
                    {new Date(doc.verifiedAt).toLocaleString()}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handlePreview(doc._id)}
                  >
                    <Eye size={13} /> Preview / Download
                  </Button>

                  {mode === "student" &&
                    request?.status !== "closed" &&
                    doc.status !== "verified" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(doc._id)}
                        className="!text-[var(--status-danger)]"
                      >
                        <Trash2 size={13} /> Remove
                      </Button>
                    )}

                  {mode === "staff" && (
                    <>
                      <Button
                        variant="navy"
                        size="sm"
                        loading={verifyingId === doc._id}
                        onClick={() => handleVerify(doc._id, "verified")}
                      >
                        <CheckCircle2 size={13} /> Verify
                      </Button>
                      <Button
                        variant="dangerOutline"
                        size="sm"
                        onClick={() => {
                          setRejectingDocId(
                            rejectingDocId === doc._id ? null : doc._id
                          );
                          setRejectReason(doc.rejectionReason || "");
                        }}
                      >
                        <XCircle size={13} /> Reject
                      </Button>
                    </>
                  )}
                </div>

                {/* STAFF REJECTION REASON COMPOSER */}
                {mode === "staff" && rejectingDocId === doc._id && (
                  <div className="pt-2 border-t border-[var(--border-color)] space-y-2">
                    <input
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Explain why this document is rejected (e.g. blurred scan, missing stamp)…"
                      className="cf-input !min-h-9 !py-1.5 text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setRejectingDocId(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={verifyingId === doc._id}
                        onClick={() => handleVerify(doc._id, "rejected")}
                      >
                        Confirm Rejection
                      </Button>
                    </div>
                  </div>
                )}

                {/* VERIFICATION HISTORY */}
                {doc.verificationHistory?.length > 1 && (
                  <div className="pt-2 border-t border-[var(--border-color)] space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
                      Verification History
                    </p>
                    {doc.verificationHistory.map((h, i) => (
                      <p key={h._id || i} className="text-[11px] text-[var(--text-secondary)]">
                        <span className="capitalize font-semibold">{h.status}</span> by{" "}
                        {h.actorName || "User"} — {h.reason} (
                        {new Date(h.createdAt).toLocaleDateString()})
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[var(--border-color)] p-4 text-center text-xs text-[var(--text-secondary)]">
          No documents uploaded for this request yet.
        </div>
      )}

      {/* STUDENT: UPLOAD ADDITIONAL SUPPORTING DOCUMENT */}
      {mode === "student" && request?.status !== "closed" && (
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-3.5 space-y-2.5">
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Upload Supporting Document (PDF, JPG, PNG · max 5 MB)
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={customDocName}
              onChange={(e) => setCustomDocName(e.target.value)}
              placeholder="Document label (e.g. Fee Receipt, ID Card)"
              className="cf-input !min-h-9 !py-1.5 text-xs flex-1"
            />
            <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#F36621] hover:bg-[#DC5414] text-white text-xs font-semibold cursor-pointer shrink-0 transition-colors">
              <Upload size={13} />
              {uploadingKey === "custom" ? "Uploading…" : "Choose File"}
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="sr-only"
                disabled={Boolean(uploadingKey)}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleFileUpload(file, { documentName: customDocName.trim() });
                  }
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </div>
      )}
    </section>
  );
}
