import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Edit2,
  Power,
  Search,
  AlertCircle,
  Building2,
  Clock,
  Compass,
  Trash2,
  FileCheck2,
  Activity,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  createCampusService,
  getManagedCampusServices,
  toggleCampusServiceStatus,
  updateCampusService,
} from "../../services/campusServices";
import { socket } from "../../services/socket";
import {
  SERVICE_CATEGORY_LABELS,
  SERVICE_CATEGORY_OPTIONS,
} from "../../lib/serviceConstants";
import { AVAILABILITY_META } from "../../lib/availabilityConstants";
import ServiceAvailabilityModal from "./ServiceAvailabilityModal";
import {
  Button,
  Badge,
  Card,
  CardHeader,
  Modal,
  EmptyState,
  PageHeader,
} from "../ui";

const EMPTY_DOC_REQ = {
  name: "",
  description: "",
  mandatory: true,
  allowDigitalUpload: true,
  acceptedFormats: ["pdf", "jpg", "jpeg", "png"],
  maxSizeMB: 5,
  instructions: "",
  requiresVerification: true,
};

const EMPTY_FORM = {
  departmentId: "",
  name: "",
  shortDescription: "",
  detailedDescription: "",
  category: "general",
  documentRequirements: [],
  eligibility: "",
  instructionsText: "",
  estimatedDuration: 5,
  location: "",
  operatingHours: "",
  contactInfo: "",
  isActive: true,
  supportsDigitalRequest: true,
  supportCategory: "other",
  supportsAppointment: false,
};

export default function ServiceManager({
  mode = "staff",
  departments = [],
  staffDepartment = null,
}) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [availabilityService, setAvailabilityService] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadServices = useCallback(async () => {
    try {
      const data = await getManagedCampusServices();
      setServices(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Unable to load services");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
    const onAvailUpdated = (payload) => {
      if (!payload?.serviceId || !payload?.liveAvailability) return;
      setServices((prev) =>
        prev.map((s) =>
          s._id === payload.serviceId
            ? { ...s, liveAvailability: payload.liveAvailability }
            : s
        )
      );
    };
    socket.on("service_availability_updated", onAvailUpdated);
    return () => socket.off("service_availability_updated", onAvailUpdated);
  }, [loadServices]);

  const openCreateModal = () => {
    setEditingService(null);
    setForm({
      ...EMPTY_FORM,
      departmentId:
        mode === "staff"
          ? staffDepartment?._id || ""
          : departments[0]?._id || "",
    });
    setModalOpen(true);
  };

  const openEditModal = (svc) => {
    setEditingService(svc);
    const existingReqs =
      Array.isArray(svc.documentRequirements) && svc.documentRequirements.length > 0
        ? svc.documentRequirements.map((d) => ({
            _id: d._id,
            name: d.name || "",
            description: d.description || "",
            mandatory: d.mandatory !== false,
            allowDigitalUpload: d.allowDigitalUpload !== false,
            acceptedFormats: d.acceptedFormats?.length
              ? d.acceptedFormats
              : ["pdf", "jpg", "jpeg", "png"],
            maxSizeMB: d.maxSizeMB || 5,
            instructions: d.instructions || "",
            requiresVerification: d.requiresVerification !== false,
          }))
        : (svc.requiredDocuments || []).map((docName) => ({
            ...EMPTY_DOC_REQ,
            name: docName,
          }));

    setForm({
      departmentId: svc.department?._id || "",
      name: svc.name || "",
      shortDescription: svc.shortDescription || "",
      detailedDescription: svc.detailedDescription || "",
      category: svc.category || "general",
      documentRequirements: existingReqs,
      eligibility: svc.eligibility || "",
      instructionsText: (svc.instructions || []).join("\n"),
      estimatedDuration: svc.estimatedDuration || 5,
      location: svc.location || "",
      operatingHours: svc.operatingHours || "",
      contactInfo: svc.contactInfo || "",
      isActive: svc.isActive !== false,
      supportsDigitalRequest: svc.supportsDigitalRequest !== false,
      supportCategory: svc.supportCategory || "other",
      supportsAppointment: Boolean(svc.supportsAppointment),
    });
    setModalOpen(true);
  };

  const addDocRequirement = () => {
    setForm((prev) => ({
      ...prev,
      documentRequirements: [...prev.documentRequirements, { ...EMPTY_DOC_REQ }],
    }));
  };

  const updateDocRequirement = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      documentRequirements: prev.documentRequirements.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const toggleDocFormat = (index, fmt) => {
    setForm((prev) => ({
      ...prev,
      documentRequirements: prev.documentRequirements.map((item, idx) => {
        if (idx !== index) return item;
        const has = item.acceptedFormats.includes(fmt);
        const next = has
          ? item.acceptedFormats.filter((f) => f !== fmt)
          : [...item.acceptedFormats, fmt];
        return { ...item, acceptedFormats: next.length > 0 ? next : ["pdf"] };
      }),
    }));
  };

  const removeDocRequirement = (index) => {
    setForm((prev) => ({
      ...prev,
      documentRequirements: prev.documentRequirements.filter((_, idx) => idx !== index),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Service name is required.");
      return;
    }
    if (mode === "admin" && !editingService && !form.departmentId) {
      toast.error("Please select a department.");
      return;
    }

    const payload = {
      departmentId: form.departmentId,
      name: form.name.trim(),
      shortDescription: form.shortDescription.trim(),
      detailedDescription: form.detailedDescription.trim(),
      category: form.category,
      documentRequirements: form.documentRequirements
        .filter((d) => d.name.trim())
        .map((d) => ({
          ...(d._id ? { _id: d._id } : {}),
          name: d.name.trim(),
          description: d.description.trim(),
          mandatory: d.mandatory,
          allowDigitalUpload: d.allowDigitalUpload,
          acceptedFormats: d.acceptedFormats,
          maxSizeMB: Number(d.maxSizeMB) || 5,
          instructions: d.instructions.trim(),
          requiresVerification: d.requiresVerification,
        })),
      eligibility: form.eligibility.trim(),
      instructions: form.instructionsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      estimatedDuration: Number(form.estimatedDuration) || 5,
      location: form.location.trim(),
      operatingHours: form.operatingHours.trim(),
      contactInfo: form.contactInfo.trim(),
      isActive: form.isActive,
      supportsDigitalRequest: form.supportsDigitalRequest,
      supportCategory: form.supportCategory,
      supportsAppointment: form.supportsAppointment,
    };

    try {
      setSaving(true);
      if (editingService) {
        await updateCampusService(editingService._id, payload);
        toast.success("Service updated.");
      } else {
        await createCampusService(payload);
        toast.success("Service added to Campus Directory.");
      }
      setModalOpen(false);
      await loadServices();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save service");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (svc) => {
    try {
      await toggleCampusServiceStatus(svc._id, !svc.isActive);
      toast.success(
        svc.isActive ? `"${svc.name}" deactivated.` : `"${svc.name}" activated.`
      );
      await loadServices();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not update availability");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (mode === "admin" && deptFilter !== "all" && s.department?._id !== deptFilter) {
        return false;
      }
      if (statusFilter === "active" && !s.isActive) return false;
      if (statusFilter === "inactive" && s.isActive) return false;
      if (statusFilter === "incomplete" && !s.isIncomplete) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.department?.name || "").toLowerCase().includes(q) ||
        (s.shortDescription || "").toLowerCase().includes(q)
      );
    });
  }, [services, search, deptFilter, statusFilter, mode]);

  const incompleteCount = services.filter((s) => s.isIncomplete).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          mode === "admin"
            ? "KIET CampusFlow · Service Governance"
            : `Department Services · ${staffDepartment?.name || "Counter"}`
        }
        title="Campus Service Directory Management"
        description={
          mode === "admin"
            ? "Manage service listings, documentation checklists, and visibility across all campus departments."
            : "Keep your department's service instructions, required documents, counter location, and availability up to date."
        }
        actions={
          <Button variant="primary" size="sm" onClick={openCreateModal}>
            <Plus size={15} /> Add Service
          </Button>
        }
      />

      {incompleteCount > 0 && (
        <div className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="flex items-center gap-2 font-semibold text-[var(--status-warning)]">
            <AlertCircle size={15} />
            {incompleteCount}{" "}
            {incompleteCount === 1 ? "service is" : "services are"} missing
            description, location, or step-by-step instructions.
          </span>
          <button
            type="button"
            onClick={() => setStatusFilter("incomplete")}
            className="font-bold text-[#F36621] hover:underline cursor-pointer"
          >
            Review incomplete
          </button>
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHeader
          title={`Configured Services (${filtered.length})`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-52">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search services…"
                  className="cf-input !min-h-9 !py-1.5 !pl-8 text-xs"
                />
              </div>
              {mode === "admin" && (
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
              )}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by availability"
                className="cf-input !w-auto !min-h-9 !py-1.5 text-xs"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="incomplete">Incomplete Info</option>
              </select>
            </div>
          }
        />

        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--text-secondary)]">
            Loading services…
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Compass}
              title="No services found"
              description="Add a service so students can discover instructions, required documents, and request options."
              actionLabel="Add Service"
              onAction={openCreateModal}
              className="!border-0 !shadow-none"
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="cf-table">
              <thead>
                <tr>
                  <th>Service</th>
                  {mode === "admin" && <th>Department</th>}
                  <th>Category</th>
                  <th>Duration</th>
                  <th>Live Availability</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((svc) => (
                  <tr key={svc._id}>
                    <td>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {svc.name}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] max-w-xs truncate">
                        {svc.shortDescription || "No short description"}
                      </p>
                      {svc.isIncomplete && (
                        <p className="text-[11px] text-[var(--status-warning)] mt-0.5">
                          Missing: {svc.missingFields.join(", ")}
                        </p>
                      )}
                    </td>
                    {mode === "admin" && (
                      <td className="text-xs font-medium">
                        <span className="inline-flex items-center gap-1">
                          <Building2 size={12} className="text-[var(--text-tertiary)]" />
                          {svc.department?.name}
                        </span>
                      </td>
                    )}
                    <td className="text-xs text-[var(--text-secondary)]">
                      {SERVICE_CATEGORY_LABELS[svc.category] || svc.category}
                    </td>
                    <td className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} /> {svc.estimatedDuration}m
                      </span>
                    </td>
                    <td>
                      {(() => {
                        const st = svc.liveAvailability?.status || "not-updated";
                        const meta =
                          AVAILABILITY_META[st] || AVAILABILITY_META["not-updated"];
                        return (
                          <Badge tone={meta.tone} dot={meta.dot} pulse={meta.pulse}>
                            {meta.label}
                          </Badge>
                        );
                      })()}
                    </td>
                    <td>
                      <Badge tone={svc.isActive ? "success" : "neutral"} dot>
                        {svc.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="navy"
                          size="sm"
                          onClick={() => setAvailabilityService(svc)}
                        >
                          <Activity size={13} /> Availability
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditModal(svc)}
                        >
                          <Edit2 size={13} /> Edit
                        </Button>
                        <Button
                          variant={svc.isActive ? "ghost" : "primary"}
                          size="sm"
                          onClick={() => handleToggleStatus(svc)}
                          title={svc.isActive ? "Deactivate service" : "Activate service"}
                        >
                          <Power size={13} />
                          {svc.isActive ? "Hide" : "Publish"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* CREATE / EDIT SERVICE MODAL */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingService ? `Edit "${editingService.name}"` : "Add Campus Service"}
        description="Configure student-facing instructions, required documents, counter details, and digital request options."
        maxWidth="max-w-2xl"
      >
        <form
          onSubmit={handleSave}
          className="space-y-4 max-h-[72vh] overflow-y-auto pr-1 custom-scrollbar"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            {mode === "admin" && !editingService && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Department <span className="text-[var(--status-danger)]">*</span>
                </label>
                <select
                  required
                  value={form.departmentId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, departmentId: e.target.value }))
                  }
                  className="cf-input text-sm"
                >
                  <option value="">Select department…</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Service Name <span className="text-[var(--status-danger)]">*</span>
              </label>
              <input
                required
                maxLength={120}
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Bonafide Certificate Issuance"
                className="cf-input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Directory Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value }))
                }
                className="cf-input text-sm"
              >
                {SERVICE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Short Summary
            </label>
            <input
              maxLength={240}
              value={form.shortDescription}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, shortDescription: e.target.value }))
              }
              placeholder="One-line summary shown on directory cards"
              className="cf-input text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Detailed Description
            </label>
            <textarea
              rows={2}
              maxLength={2000}
              value={form.detailedDescription}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, detailedDescription: e.target.value }))
              }
              placeholder="Detailed overview of what this service provides…"
              className="cf-input resize-none text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Step-by-Step Instructions (one per line)
            </label>
            <textarea
              rows={3}
              value={form.instructionsText}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, instructionsText: e.target.value }))
              }
              placeholder={"Verify details on ERP\nSubmit request or visit counter"}
              className="cf-input resize-none text-sm"
            />
          </div>

          {/* STRUCTURED DOCUMENT REQUIREMENTS BUILDER */}
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 size={15} className="text-[#F36621]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                  Document Requirements ({form.documentRequirements.length})
                </span>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={addDocRequirement}>
                <Plus size={13} /> Add Document
              </Button>
            </div>

            {form.documentRequirements.length === 0 ? (
              <p className="text-xs text-[var(--text-tertiary)]">
                No document requirements configured yet. Click &ldquo;Add Document&rdquo; to specify
                required proofs and upload rules.
              </p>
            ) : (
              <div className="space-y-3">
                {form.documentRequirements.map((doc, idx) => (
                  <div
                    key={doc._id || idx}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-card)] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase text-[var(--text-tertiary)]">
                        Document #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeDocRequirement(idx)}
                        aria-label={`Remove document ${idx + 1}`}
                        className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <input
                        placeholder="Document name (e.g. College ID Card)"
                        value={doc.name}
                        onChange={(e) => updateDocRequirement(idx, "name", e.target.value)}
                        className="cf-input !min-h-9 !py-1.5 text-xs"
                      />
                      <input
                        placeholder="Purpose / short description"
                        value={doc.description}
                        onChange={(e) =>
                          updateDocRequirement(idx, "description", e.target.value)
                        }
                        className="cf-input !min-h-9 !py-1.5 text-xs"
                      />
                    </div>

                    <input
                      placeholder="Preparation instructions (e.g. Front & back scan in one PDF)"
                      value={doc.instructions}
                      onChange={(e) =>
                        updateDocRequirement(idx, "instructions", e.target.value)
                      }
                      className="cf-input !min-h-9 !py-1.5 text-xs"
                    />

                    <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                      <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={doc.mandatory}
                          onChange={(e) =>
                            updateDocRequirement(idx, "mandatory", e.target.checked)
                          }
                          className="accent-[#F36621]"
                        />
                        Mandatory
                      </label>
                      <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={doc.allowDigitalUpload}
                          onChange={(e) =>
                            updateDocRequirement(
                              idx,
                              "allowDigitalUpload",
                              e.target.checked
                            )
                          }
                          className="accent-[#F36621]"
                        />
                        Allow Digital Upload
                      </label>
                      <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={doc.requiresVerification}
                          onChange={(e) =>
                            updateDocRequirement(
                              idx,
                              "requiresVerification",
                              e.target.checked
                            )
                          }
                          className="accent-[#F36621]"
                        />
                        Requires Staff Verification
                      </label>
                    </div>

                    {doc.allowDigitalUpload && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-color)] text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-[var(--text-tertiary)] font-semibold">
                            Formats:
                          </span>
                          {["pdf", "jpg", "jpeg", "png"].map((fmt) => (
                            <label
                              key={fmt}
                              className="inline-flex items-center gap-1 uppercase text-[11px] font-semibold cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={doc.acceptedFormats.includes(fmt)}
                                onChange={() => toggleDocFormat(idx, fmt)}
                                className="accent-[#F36621]"
                              />
                              {fmt}
                            </label>
                          ))}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-[var(--text-tertiary)] font-semibold">
                            Max MB:
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={doc.maxSizeMB}
                            onChange={(e) =>
                              updateDocRequirement(idx, "maxSizeMB", e.target.value)
                            }
                            className="cf-input !w-16 !min-h-8 !py-1 text-xs"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Location / Counter
              </label>
              <input
                maxLength={200}
                value={form.location}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, location: e.target.value }))
                }
                placeholder="e.g. Admin Block, Counter 2"
                className="cf-input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Operating Hours
              </label>
              <input
                maxLength={160}
                value={form.operatingHours}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, operatingHours: e.target.value }))
                }
                placeholder="e.g. Mon–Fri, 10:00 AM – 4:00 PM"
                className="cf-input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Est. Duration (min)
              </label>
              <input
                type="number"
                min={1}
                max={240}
                value={form.estimatedDuration}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, estimatedDuration: e.target.value }))
                }
                className="cf-input text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Eligibility / Prerequisites
              </label>
              <input
                maxLength={500}
                value={form.eligibility}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, eligibility: e.target.value }))
                }
                placeholder="e.g. Active enrolled KIET students"
                className="cf-input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Contact Information
              </label>
              <input
                maxLength={200}
                value={form.contactInfo}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, contactInfo: e.target.value }))
                }
                placeholder="Department email or desk extension"
                className="cf-input text-sm"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-4 grid sm:grid-cols-2 gap-3 text-xs">
            <label className="flex items-center gap-2 font-semibold text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={form.supportsDigitalRequest}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    supportsDigitalRequest: e.target.checked,
                  }))
                }
                className="accent-[#F36621] w-4 h-4 rounded"
              />
              Supports Digital Service Request
            </label>

            <label className="flex items-center gap-2 font-semibold text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={form.supportsAppointment}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    supportsAppointment: e.target.checked,
                  }))
                }
                className="accent-[#F36621] w-4 h-4 rounded"
              />
              Supports Scheduled Appointments
            </label>

            {form.supportsDigitalRequest && (
              <div className="sm:col-span-2 pt-1">
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Linked Support Request Category
                </label>
                <select
                  value={form.supportCategory}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, supportCategory: e.target.value }))
                  }
                  className="cf-input text-sm"
                >
                  <option value="term-registration">Term Registration</option>
                  <option value="college-email">College Email</option>
                  <option value="erp">ERP</option>
                  <option value="documents">Documents</option>
                  <option value="other">Other</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editingService ? "Save Changes" : "Create Service"}
            </Button>
          </div>
        </form>
      </Modal>

      <ServiceAvailabilityModal
        key={availabilityService?._id || "closed"}
        service={availabilityService}
        onClose={() => setAvailabilityService(null)}
        onSaved={() => loadServices()}
      />
    </div>
  );
}
