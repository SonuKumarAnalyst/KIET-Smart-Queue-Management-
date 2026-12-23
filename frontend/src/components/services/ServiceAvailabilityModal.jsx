import { useEffect, useState } from "react";
import { Activity, CalendarClock, History, RotateCcw } from "lucide-react";
import toast from "react-hot-toast";
import {
  getServiceAvailabilityHistory,
  restoreServiceAvailability,
  updateServiceAvailability,
  updateServiceSchedule,
} from "../../services/campusServices";
import {
  AVAILABILITY_EDIT_OPTIONS,
  AVAILABILITY_META,
  WEEKDAYS,
} from "../../lib/availabilityConstants";
import { Badge, Button, Modal } from "../ui";

const toLocalInputValue = (isoOrDate) => {
  if (!isoOrDate) return "";
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};

export default function ServiceAvailabilityModal({ service, onClose, onSaved }) {
  const [tab, setTab] = useState("status");
  const [saving, setSaving] = useState(false);

  const live = service?.liveAvailability || {};
  const sched = service?.schedule || {};

  const [status, setStatus] = useState(
    live.status && live.status !== "not-updated" ? live.status : "available"
  );
  const [operationalNote, setOperationalNote] = useState(live.operationalNote || "");
  const [expectedReopenAt, setExpectedReopenAt] = useState(
    toLocalInputValue(live.expectedReopenAt)
  );
  const [overrideExpiresAt, setOverrideExpiresAt] = useState(
    toLocalInputValue(live.overrideExpiresAt)
  );
  const [maxCapacity, setMaxCapacity] = useState(
    live.maxCapacity != null ? String(live.maxCapacity) : ""
  );

  // Schedule state
  const [workingDays, setWorkingDays] = useState(sched.workingDays || []);
  const [openTime, setOpenTime] = useState(sched.openTime || "");
  const [closeTime, setCloseTime] = useState(sched.closeTime || "");
  const [breakStart, setBreakStart] = useState(sched.breakStart || "");
  const [breakEnd, setBreakEnd] = useState(sched.breakEnd || "");
  const [timezone, setTimezone] = useState(sched.timezone || "Asia/Kolkata");

  // History state
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (!service?._id || tab !== "history") return;
    let active = true;
    setLoadingHistory(true);
    getServiceAvailabilityHistory(service._id)
      .then((res) => {
        if (active) setHistory(res.history || []);
      })
      .catch(() => {
        if (active) toast.error("Unable to load availability history");
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [service?._id, tab]);

  const toggleDay = (dayVal) => {
    setWorkingDays((prev) =>
      prev.includes(dayVal) ? prev.filter((d) => d !== dayVal) : [...prev, dayVal]
    );
  };

  const handleSaveStatus = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await updateServiceAvailability(service._id, {
        status,
        operationalNote,
        expectedReopenAt: expectedReopenAt ? new Date(expectedReopenAt).toISOString() : null,
        overrideExpiresAt: overrideExpiresAt
          ? new Date(overrideExpiresAt).toISOString()
          : null,
        maxCapacity: maxCapacity ? Number(maxCapacity) : null,
      });
      toast.success("Live service availability updated.");
      onSaved?.(res.service);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update availability");
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreNormal = async () => {
    try {
      setSaving(true);
      const res = await restoreServiceAvailability(service._id);
      toast.success("Restored normal availability.");
      onSaved?.(res.service);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to restore availability");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await updateServiceSchedule(service._id, {
        workingDays,
        openTime,
        closeTime,
        breakStart,
        breakEnd,
        timezone,
      });
      toast.success("Operational schedule updated.");
      onSaved?.(res.service);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save schedule");
    } finally {
      setSaving(false);
    }
  };

  const currentMeta =
    AVAILABILITY_META[live.status || "not-updated"] || AVAILABILITY_META["not-updated"];

  return (
    <Modal
      open={Boolean(service)}
      onClose={onClose}
      title={service ? `Live Availability — ${service.name}` : "Live Availability"}
      description={service?.department?.name}
      maxWidth="max-w-xl"
    >
      <div className="space-y-5">
        {/* CURRENT STATUS SUMMARY */}
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[var(--text-secondary)]">Current:</span>
            <Badge tone={currentMeta.tone} dot={currentMeta.dot} pulse={currentMeta.pulse}>
              {currentMeta.label}
            </Badge>
            {live.isManualOverride && <Badge tone="navy">Manual Override</Badge>}
          </div>
          {live.lastUpdatedAt && (
            <span className="text-[11px] text-[var(--text-tertiary)]">
              Updated {new Date(live.lastUpdatedAt).toLocaleString()}
            </span>
          )}
        </div>

        {/* SUB-TABS */}
        <div className="flex gap-1.5 border-b border-[var(--border-color)] pb-2">
          {[
            { id: "status", label: "Live Status", icon: Activity },
            { id: "schedule", label: "Schedule", icon: CalendarClock },
            { id: "history", label: "History", icon: History },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#02324D] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <Icon size={14} /> {item.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: LIVE STATUS */}
        {tab === "status" && (
          <form onSubmit={handleSaveStatus} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Availability Status
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {AVAILABILITY_EDIT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatus(opt.value)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer ${
                      status === opt.value
                        ? "border-[#F36621] bg-[var(--kiet-orange-soft)] text-[#F36621]"
                        : "border-[var(--border-color)] bg-[var(--surface-card)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Operational Note (visible to students)
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={operationalNote}
                onChange={(e) => setOperationalNote(e.target.value)}
                placeholder="e.g. Server maintenance in progress, or Counter 2 handling priority tokens…"
                className="cf-input resize-none text-sm"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Expected Reopening Time (optional)
                </label>
                <input
                  type="datetime-local"
                  value={expectedReopenAt}
                  onChange={(e) => setExpectedReopenAt(e.target.value)}
                  className="cf-input text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Override Expires At (optional)
                </label>
                <input
                  type="datetime-local"
                  value={overrideExpiresAt}
                  onChange={(e) => setOverrideExpiresAt(e.target.value)}
                  className="cf-input text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Max Service Capacity (optional)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                placeholder="Leave blank for unlimited"
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(e.target.value)}
                className="cf-input text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={saving}
                onClick={handleRestoreNormal}
              >
                <RotateCcw size={14} /> Restore Normal Availability
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={saving}>
                  Save Live Status
                </Button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: OPERATIONAL SCHEDULE */}
        {tab === "schedule" && (
          <form onSubmit={handleSaveSchedule} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Working Days
              </label>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((day) => {
                  const selected = workingDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#02324D] text-white border-[#02324D]"
                          : "bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-color)]"
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Opening Time
                </label>
                <input
                  type="time"
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                  className="cf-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Closing Time
                </label>
                <input
                  type="time"
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  className="cf-input text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Break Start (optional)
                </label>
                <input
                  type="time"
                  value={breakStart}
                  onChange={(e) => setBreakStart(e.target.value)}
                  className="cf-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Break End (optional)
                </label>
                <input
                  type="time"
                  value={breakEnd}
                  onChange={(e) => setBreakEnd(e.target.value)}
                  className="cf-input text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Campus Timezone
              </label>
              <input
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="Asia/Kolkata"
                className="cf-input text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <Button type="button" variant="secondary" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={saving}>
                Save Schedule
              </Button>
            </div>
          </form>
        )}

        {/* TAB 3: AVAILABILITY HISTORY */}
        {tab === "history" && (
          <div className="max-h-72 overflow-y-auto space-y-2.5 custom-scrollbar">
            {loadingHistory ? (
              <p className="text-center text-xs text-[var(--text-secondary)] py-6">
                Loading history…
              </p>
            ) : history.length === 0 ? (
              <p className="text-center text-xs text-[var(--text-secondary)] py-8">
                No availability changes recorded yet.
              </p>
            ) : (
              history.map((entry, idx) => (
                <div
                  key={entry._id || idx}
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-3 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[var(--text-primary)] capitalize">
                      {entry.previousStatus?.replace("-", " ")} →{" "}
                      {entry.newStatus?.replace("-", " ")}
                    </span>
                    <span className="text-[11px] text-[var(--text-tertiary)]">
                      {new Date(entry.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[var(--text-secondary)]">
                    By {entry.changedByName} ({entry.changedByRole})
                  </p>
                  {entry.operationalNote && (
                    <p className="text-[var(--text-primary)]">{entry.operationalNote}</p>
                  )}
                  {entry.expectedReopenAt && (
                    <p className="text-[11px] text-[#F36621]">
                      Expected reopen: {new Date(entry.expectedReopenAt).toLocaleString()}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
