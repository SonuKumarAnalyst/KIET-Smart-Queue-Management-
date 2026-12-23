import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ShieldCheck,
  ShieldAlert,
  Printer,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Building2,
  FileCheck2,
  Hash,
  Search,
} from "lucide-react";
import api from "../services/api";
import { Badge, Button, Card } from "../components/ui";
import { REQUEST_STATUS_META } from "../lib/supportConstants";

export default function VerifySlip() {
  const { referenceId } = useParams();
  const navigate = useNavigate();
  const [lookupInput, setLookupInput] = useState(referenceId || "");
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(Boolean(referenceId));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!referenceId) return;
    let cancelled = false;
    const run = async () => {
      try {
        setLoading(true);
        setError("");
        const res = await api.get(`/support/verify/${encodeURIComponent(referenceId)}`);
        if (!cancelled) setRecord(res.data);
      } catch (err) {
        if (!cancelled) {
          setRecord(null);
          setError(
            err.response?.data?.message ||
              "No verified KIET CampusFlow record matched this reference ID."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [referenceId]);

  const handleLookup = (e) => {
    e.preventDefault();
    const cleaned = lookupInput.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  };

  const statusMeta = record?.status
    ? REQUEST_STATUS_META[record.status] || REQUEST_STATUS_META.open
    : null;

  return (
    <main className="min-h-screen bg-[var(--bg-primary)] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* TOP NAV BAR (hidden in print) */}
        <div className="flex items-center justify-between gap-3 print:hidden">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft size={14} /> Back to KIET CampusFlow
          </Link>
          {record?.verified && (
            <Button size="sm" variant="primary" onClick={() => window.print()}>
              <Printer size={14} /> Print / Save Slip PDF
            </Button>
          )}
        </div>

        {/* LOOKUP SEARCH BAR (hidden in print) */}
        <Card className="p-4 print:hidden">
          <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
              />
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Enter CampusFlow Reference ID (e.g. CF-2026-900001)…"
                className="cf-input !pl-9 text-sm"
              />
            </div>
            <Button type="submit" variant="navy">
              Verify Record
            </Button>
          </form>
        </Card>

        {loading && (
          <Card className="p-10 text-center space-y-3">
            <div className="w-10 h-10 rounded-full border-2 border-[#F36621] border-t-transparent animate-spin mx-auto" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Verifying official KIET CampusFlow record…
            </p>
          </Card>
        )}

        {!loading && error && (
          <Card className="p-8 text-center space-y-3 border-red-500/35">
            <div className="w-12 h-12 rounded-2xl bg-red-500/12 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
              <ShieldAlert size={24} />
            </div>
            <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Verification Failed
            </h1>
            <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
              {error}
            </p>
          </Card>
        )}

        {!loading && record?.verified && (
          <Card className="overflow-hidden border-2 border-[#02324D]/25 dark:border-sky-400/25 shadow-[var(--shadow-lg)]">
            {/* OFFICIAL KIET CERTIFICATE HEADER */}
            <div className="bg-[#02324D] text-white p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="bg-white rounded-xl px-2.5 py-1.5 shadow-sm">
                  <img
                    src="/assets/kiet-university-logo.jpg"
                    alt="KIET Deemed to be University"
                    className="h-9 w-auto object-contain"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#FF8A4C]">
                    Official Digital Service Verification Slip
                  </p>
                  <h1 className="font-display text-lg sm:text-xl font-extrabold mt-0.5">
                    {record.institution}
                  </h1>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-xs font-bold">
                <ShieldCheck size={15} /> Verified Authentic
              </div>
            </div>

            {/* BODY */}
            <div className="p-6 sm:p-8 space-y-6 bg-[var(--surface-card)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pb-5 border-b border-[var(--border-color)]">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-tertiary)]">
                    Reference ID
                  </p>
                  <p className="font-mono text-2xl font-extrabold text-[#02324D] dark:text-sky-300 tracking-tight">
                    {record.referenceId}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {statusMeta && (
                      <Badge tone={statusMeta.tone} dot>
                        {statusMeta.label}
                      </Badge>
                    )}
                    <Badge tone="navy">{record.departmentName}</Badge>
                  </div>
                </div>

                {record.qrDataUrl && (
                  <div className="shrink-0 bg-white p-2.5 rounded-2xl border border-[var(--border-color)] shadow-xs text-center self-start sm:self-center">
                    <img
                      src={record.qrDataUrl}
                      alt={`QR code for ${record.referenceId}`}
                      className="w-28 h-28 object-contain"
                    />
                    <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500 mt-1">
                      Scan to Verify
                    </p>
                  </div>
                )}
              </div>

              {/* STRUCTURED METADATA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl bg-[var(--surface-subtle)] p-3.5 border border-[var(--border-color)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1.5">
                    <Building2 size={12} /> Service / Subject
                  </p>
                  <p className="font-bold text-[var(--text-primary)] mt-1">
                    {record.serviceName}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {record.subject}
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--surface-subtle)] p-3.5 border border-[var(--border-color)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1.5">
                    <CheckCircle2 size={12} /> Student &amp; Approving Office
                  </p>
                  <p className="font-bold text-[var(--text-primary)] mt-1">
                    {record.studentInitials}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Handled by: {record.approvedBy}
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--surface-subtle)] p-3.5 border border-[var(--border-color)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1.5">
                    <Clock size={12} /> Submitted &amp; Updated
                  </p>
                  <p className="text-xs font-semibold text-[var(--text-primary)] mt-1">
                    Submitted: {new Date(record.submittedAt).toLocaleString("en-IN")}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Last Update: {new Date(record.lastUpdatedAt).toLocaleString("en-IN")}
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--surface-subtle)] p-3.5 border border-[var(--border-color)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1.5">
                    <Hash size={12} /> Authenticity Fingerprint
                  </p>
                  <p className="font-mono text-xs font-bold text-[#F36621] mt-1 tracking-wider">
                    SHA256 · {record.verificationHash}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    Tamper-evident database verification
                  </p>
                </div>
              </div>

              {/* VERIFIED DOCUMENTS */}
              {Array.isArray(record.verifiedDocuments) &&
                record.verifiedDocuments.length > 0 && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 mb-2">
                      <FileCheck2 size={14} /> Verified Supporting Documents (
                      {record.verifiedDocuments.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {record.verifiedDocuments.map((docName, idx) => (
                        <Badge key={idx} tone="success">
                          {docName}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

              <p className="text-[11px] text-[var(--text-tertiary)] text-center pt-2 border-t border-[var(--border-color)]">
                Generated by KIET CampusFlow · Unified Campus Service Management Platform.
                Privacy-safe verification view (no personal contact info or uploaded files exposed).
              </p>
            </div>
          </Card>
        )}
      </div>
    </main>
  );
}
