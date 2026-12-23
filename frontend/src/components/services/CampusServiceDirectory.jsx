import { useEffect, useMemo, useState } from "react";
import { motion as Motion } from "framer-motion";
import {
  Search,
  Building2,
  Clock,
  MapPin,
  FileText,
  ArrowUpRight,
  Compass,
  Filter,
} from "lucide-react";
import { getActiveCampusServices } from "../../services/campusServices";
import { socket } from "../../services/socket";
import {
  SERVICE_CATEGORY_LABELS,
  SERVICE_CATEGORY_OPTIONS,
} from "../../lib/serviceConstants";
import {
  AVAILABILITY_EDIT_OPTIONS,
  AVAILABILITY_META,
} from "../../lib/availabilityConstants";
import { Badge, Card, CardSkeleton, EmptyState, PageHeader } from "../ui";
import ServiceDetailDrawer from "./ServiceDetailDrawer";
import { staggerContainer, staggerItem } from "../../lib/motion";

export default function CampusServiceDirectory({
  departments = [],
  onSubmitRequest,
  onJoinQueue,
  onBookAppointment,
}) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [digitalOnly, setDigitalOnly] = useState(false);
  const [selectedService, setSelectedService] = useState(null);

  useEffect(() => {
    let active = true;
    const fetchAll = () => {
      getActiveCampusServices()
        .then((data) => {
          if (active) setServices(Array.isArray(data) ? data : []);
        })
        .catch((err) => console.error("Load campus services failed:", err))
        .finally(() => {
          if (active) setLoading(false);
        });
    };

    fetchAll();
    socket.emit("join_services_directory");

    const onAvailabilityUpdated = (payload) => {
      if (!payload?.serviceId || !payload?.liveAvailability) return;
      setServices((prev) =>
        prev.map((s) =>
          s._id === payload.serviceId
            ? { ...s, liveAvailability: payload.liveAvailability }
            : s
        )
      );
      setSelectedService((prev) =>
        prev && prev._id === payload.serviceId
          ? { ...prev, liveAvailability: payload.liveAvailability }
          : prev
      );
    };

    const onReconnect = () => {
      socket.emit("join_services_directory");
      fetchAll();
    };

    socket.on("service_availability_updated", onAvailabilityUpdated);
    socket.on("connect", onReconnect);

    return () => {
      active = false;
      socket.off("service_availability_updated", onAvailabilityUpdated);
      socket.off("connect", onReconnect);
    };
  }, []);

  const departmentOptions = useMemo(() => {
    if (departments.length > 0) return departments;
    const map = new Map();
    services.forEach((s) => {
      if (s.department?._id) map.set(s.department._id, s.department);
    });
    return Array.from(map.values());
  }, [departments, services]);

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((svc) => {
      if (deptFilter !== "all" && svc.department?._id !== deptFilter) return false;
      if (categoryFilter !== "all" && svc.category !== categoryFilter) return false;
      if (
        availabilityFilter !== "all" &&
        (svc.liveAvailability?.status || "not-updated") !== availabilityFilter
      ) {
        return false;
      }
      if (digitalOnly && !svc.supportsDigitalRequest) return false;
      if (!q) return true;
      return (
        svc.name.toLowerCase().includes(q) ||
        svc.shortDescription.toLowerCase().includes(q) ||
        svc.detailedDescription.toLowerCase().includes(q) ||
        (svc.department?.name || "").toLowerCase().includes(q) ||
        (svc.requiredDocuments || []).some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [services, search, deptFilter, categoryFilter, availabilityFilter, digitalOnly]);

  const clearFilters = () => {
    setSearch("");
    setDeptFilter("all");
    setCategoryFilter("all");
    setAvailabilityFilter("all");
    setDigitalOnly(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="KIET CampusFlow · Discover & Prepare"
        title="Campus Services Directory"
        description="Find which KIET department handles your request, review required documents, and take action directly."
      />

      {/* SEARCH & FILTER BAR */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-5">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search services, departments, or documents…"
              className="cf-input !pl-10 text-sm"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Filter by department"
              className="cf-input text-sm"
            >
              <option value="all">All Departments</option>
              {departmentOptions.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
              aria-label="Filter by availability"
              className="cf-input text-sm"
            >
              <option value="all">All Availability</option>
              {AVAILABILITY_EDIT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
              <option value="not-updated">Not Updated</option>
            </select>
          </div>

          <div className="md:col-span-2 flex items-center">
            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] px-3 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] w-full cursor-pointer">
              <input
                type="checkbox"
                checked={digitalOnly}
                onChange={(e) => setDigitalOnly(e.target.checked)}
                className="accent-[#F36621] w-4 h-4 rounded"
              />
              <span>Digital only</span>
            </label>
          </div>
        </div>

        {/* CATEGORY PILLS */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-tertiary)] shrink-0 mr-1">
            <Filter size={13} /> Category:
          </span>
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
              categoryFilter === "all"
                ? "bg-[#02324D] text-white border-[#02324D]"
                : "bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-[var(--border-strong)]"
            }`}
          >
            All ({services.length})
          </button>
          {SERVICE_CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setCategoryFilter(opt.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
                categoryFilter === opt.value
                  ? "bg-[#F36621] text-white border-[#F36621]"
                  : "bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-[var(--border-strong)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </Card>

      {/* SERVICE CARDS GRID */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <CardSkeleton lines={4} />
          <CardSkeleton lines={4} />
          <CardSkeleton lines={4} />
        </div>
      ) : filteredServices.length === 0 ? (
        <EmptyState
          icon={Compass}
          title={
            services.length === 0
              ? "No campus services published yet"
              : "No services match your filters"
          }
          description={
            services.length === 0
              ? "Active services configured by KIET departments will appear here automatically."
              : "Try broadening your search terms or clearing the active filters."
          }
          actionLabel={services.length > 0 ? "Clear Filters" : undefined}
          onAction={services.length > 0 ? clearFilters : undefined}
        />
      ) : (
        <Motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {filteredServices.map((svc) => {
            const availStatus = svc.liveAvailability?.status || "not-updated";
            const availMeta =
              AVAILABILITY_META[availStatus] || AVAILABILITY_META["not-updated"];
            return (
            <Motion.button
              key={svc._id}
              variants={staggerItem}
              type="button"
              onClick={() => setSelectedService(svc)}
              className="cf-card cf-card-interactive text-left p-5 flex flex-col justify-between cursor-pointer group"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                  <Badge
                    tone={availMeta.tone}
                    dot={availMeta.dot}
                    pulse={availMeta.pulse}
                  >
                    {availMeta.label}
                  </Badge>
                  <Badge tone="navy">
                    {SERVICE_CATEGORY_LABELS[svc.category] || svc.category}
                  </Badge>
                </div>

                <h3 className="font-display text-base font-bold text-[var(--text-primary)] group-hover:text-[#F36621] transition-colors">
                  {svc.name}
                </h3>

                <p className="mt-1 text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Building2 size={13} className="shrink-0" />
                  {svc.department?.name}
                </p>

                <p className="mt-2.5 text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                  {svc.shortDescription ||
                    svc.detailedDescription ||
                    "View department instructions, counter location, and preparation checklist."}
                </p>

                {svc.liveAvailability?.operationalNote && (
                  <p className="mt-2.5 text-[11px] font-medium text-[var(--text-primary)] bg-[var(--surface-subtle)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 line-clamp-2">
                    {svc.liveAvailability.operationalNote}
                  </p>
                )}
              </div>

              <div className="mt-5 pt-3.5 border-t border-[var(--border-color)] flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <Clock size={12} /> ~{svc.estimatedDuration || 5}m
                  </span>
                  {svc.location && (
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin size={12} className="shrink-0" />
                      <span className="truncate">{svc.location}</span>
                    </span>
                  )}
                  {svc.requiredDocuments?.length > 0 && (
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <FileText size={12} /> {svc.requiredDocuments.length} docs
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#F36621] shrink-0">
                  Details <ArrowUpRight size={13} />
                </span>
              </div>
            </Motion.button>
            );
          })}
        </Motion.div>
      )}

      <ServiceDetailDrawer
        service={selectedService}
        onClose={() => setSelectedService(null)}
        onSubmitRequest={onSubmitRequest}
        onJoinQueue={onJoinQueue}
        onBookAppointment={onBookAppointment}
      />
    </div>
  );
}
