import { useCallback, useEffect, useState } from "react";
import { Database, RefreshCcw, RotateCcw, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import {
  getAdminDemoStatus,
  seedDemoEnvironment,
  resetDemoEnvironment,
  reseedDemoEnvironment,
} from "../../services/demo";
import { Button, Badge, Card, ConfirmDialog } from "../ui";

export default function DemoControlsCard({ onChanged }) {
  const [status, setStatus] = useState(null);
  const [busyAction, setBusyAction] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const data = await getAdminDemoStatus();
      setStatus(data);
    } catch {
      // Hidden unless authorized admin in enabled environment
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  if (!status?.demoModeEnabled) return null;

  const runAction = async (type, fn, successMsg) => {
    try {
      setBusyAction(type);
      await fn();
      await loadStatus();
      onChanged?.();
      toast.success(successMsg);
    } catch (err) {
      toast.error(err?.response?.data?.message || `Unable to ${type} workspace dataset.`);
    } finally {
      setBusyAction("");
      setConfirmReset(false);
    }
  };

  const counts = status.counts || {};

  return (
    <>
      <Card className="p-5 border-[var(--border-color)] bg-[var(--surface-subtle)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck size={16} className="text-[#02324D] dark:text-sky-300" />
              <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Workspace Dataset Controls
              </h3>
              <Badge tone="navy">Admin Restricted</Badge>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Manage isolated sandbox workspace records independently of production data.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-[var(--text-secondary)]">
              <span><strong>{counts.departments || 0}</strong> Depts</span>
              <span>·</span>
              <span><strong>{counts.services || 0}</strong> Services</span>
              <span>·</span>
              <span><strong>{counts.users || 0}</strong> Accounts</span>
              <span>·</span>
              <span><strong>{counts.supportRequests || 0}</strong> Requests</span>
              <span>·</span>
              <span><strong>{counts.tickets || 0}</strong> Tickets</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="secondary"
              loading={busyAction === "seed"}
              disabled={Boolean(busyAction)}
              onClick={() =>
                runAction("seed", seedDemoEnvironment, "Workspace dataset synchronized.")
              }
            >
              <Database size={14} /> Populate
            </Button>
            <Button
              size="sm"
              variant="primary"
              loading={busyAction === "reseed"}
              disabled={Boolean(busyAction)}
              onClick={() =>
                runAction("reseed", reseedDemoEnvironment, "Workspace dataset refreshed.")
              }
            >
              <RefreshCcw size={14} /> Refresh Fresh
            </Button>
            <Button
              size="sm"
              variant="danger"
              loading={busyAction === "reset"}
              disabled={Boolean(busyAction)}
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw size={14} /> Clear Sandbox
            </Button>
          </div>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() =>
          runAction("reset", resetDemoEnvironment, "Isolated sandbox records cleared.")
        }
        title="Clear Isolated Dataset?"
        description="This removes only isolated sandbox departments, services, requests, tickets, and accounts. Production records remain untouched."
        confirmLabel="Confirm Clear"
        variant="danger"
        loading={busyAction === "reset"}
      />
    </>
  );
}
