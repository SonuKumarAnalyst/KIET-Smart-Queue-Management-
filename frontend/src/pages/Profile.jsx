import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Mail,
  Shield,
  Building,
  Calendar,
  Edit2,
  Check,
  Lock,
  Activity,
  QrCode,
  BarChart3,
  ShieldCheck,
  LayoutDashboard,
  PlusCircle,
  RotateCcw,
  Settings,
  Users,
  MessageSquare,
  HelpCircle,
  Scale,
  Compass,
  Sparkles,
} from "lucide-react";
import { motion as Motion } from "framer-motion";
import api from "../services/api";
import toast from "react-hot-toast";
import DashboardSidebar from "../components/DashboardSidebar";
import { Button, Badge, PageHeader, CardSkeleton } from "../components/ui";
import { pageTransition } from "../lib/motion";

export default function Profile() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const res = await api.get("/auth/profile");
      setProfile(res.data);
      setFullName(res.data.fullName);
      setEmail(res.data.email);
    } catch {
      toast.error("Failed to load profile");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.put("/auth/profile", { fullName, email, password });
      toast.success("Profile updated successfully.");
      setEditing(false);
      setPassword("");
      fetchProfile();
    } catch (err) {
      toast.error(err.response?.data?.message || "Profile update failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !profile) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] p-8 max-w-4xl mx-auto">
        <CardSkeleton lines={5} />
      </div>
    );
  }

  const tabs =
    profile.role === "admin"
      ? [
          { id: "overview", label: "Departments", icon: LayoutDashboard },
          { id: "services", label: "Service Directory", icon: Compass },
          { id: "intelligence", label: "Service Intelligence", icon: Sparkles },
          { id: "analytics", label: "Analytics", icon: BarChart3 },
          { id: "staff", label: "Staff Roster", icon: Users },
          { id: "balancing", label: "Load Balancing", icon: Scale },
          { id: "feedback", label: "Feedback", icon: MessageSquare },
          { id: "audit", label: "Audit Logs", icon: ShieldCheck },
          { id: "profile", label: "My Profile", icon: User },
        ]
      : profile.role === "staff"
      ? [
          { id: "overview", label: "Live Operations", icon: Activity },
          { id: "helpdesk", label: "Support Requests", icon: HelpCircle },
          { id: "services", label: "Dept. Services", icon: Compass },
          { id: "intelligence", label: "Dept. Intelligence", icon: BarChart3 },
          { id: "appointments", label: "Appointments", icon: Calendar },
          { id: "history", label: "Emergency Log", icon: RotateCcw },
          { id: "settings", label: "Queue Controls", icon: Settings },
          { id: "qr", label: "QR Access Code", icon: QrCode },
          { id: "profile", label: "My Profile", icon: User },
        ]
      : [
          { id: "dashboard", label: "Overview", icon: LayoutDashboard },
          { id: "services", label: "Campus Services", icon: Compass },
          { id: "join", label: "Join Queue", icon: PlusCircle },
          { id: "helpdesk", label: "Requests & Help", icon: HelpCircle },
          { id: "appointments", label: "Appointments", icon: Calendar },
          { id: "history", label: "History", icon: RotateCcw },
          { id: "profile", label: "My Profile", icon: User },
        ];

  return (
    <div className="flex min-h-screen bg-[var(--bg-primary)]">
      <DashboardSidebar
        title={`${profile.role.charAt(0).toUpperCase() + profile.role.slice(1)} Workspace`}
        tabs={tabs}
        activeTab="profile"
        setActiveTab={(tab) => navigate(`/${profile.role}`, { state: { tab } })}
      />

      <main className="flex-1 md:ml-64 p-5 sm:p-8 pt-22 md:pt-8">
        <Motion.div
          variants={pageTransition}
          initial="initial"
          animate="animate"
          className="max-w-5xl mx-auto"
        >
          <PageHeader
            eyebrow="Account"
            title="My Profile"
            description="Manage your KIET CampusFlow identity and account security settings."
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* SUMMARY CARD */}
            <div className="lg:col-span-4">
              <div className="cf-card p-6 text-center">
                <div className="w-20 h-20 rounded-2xl bg-[#02324D] text-white font-display text-2xl font-bold flex items-center justify-center mx-auto mb-4">
                  {profile.fullName?.charAt(0).toUpperCase() || "U"}
                </div>
                <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  {profile.fullName}
                </h2>
                <div className="mt-2">
                  <Badge tone="orange" className="capitalize">
                    {profile.role}
                  </Badge>
                </div>

                <div className="mt-6 pt-6 border-t border-[var(--border-color)] space-y-3 text-left text-sm">
                  <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <Mail size={15} className="shrink-0" />
                    <span className="text-[var(--text-primary)] truncate">
                      {profile.email}
                    </span>
                  </div>
                  {profile.department && (
                    <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                      <Building size={15} className="shrink-0" />
                      <span className="text-[var(--text-primary)]">
                        {profile.department.name}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <Calendar size={15} className="shrink-0" />
                    <span className="text-[var(--text-primary)]">
                      Joined {new Date(profile.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* EDIT SETTINGS CARD */}
            <div className="lg:col-span-8">
              <div className="cf-card p-6 sm:p-8">
                <div className="flex items-center justify-between gap-4 pb-5 mb-6 border-b border-[var(--border-color)]">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                      Account Details
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Update your name, email address, or account password.
                    </p>
                  </div>
                  {!editing ? (
                    <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                      <Edit2 size={14} /> Edit Profile
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditing(false);
                        setFullName(profile.fullName);
                        setEmail(profile.email);
                        setPassword("");
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>

                <form onSubmit={handleUpdate} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                        Full Name
                      </label>
                      <input
                        disabled={!editing}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="cf-input disabled:opacity-70 disabled:bg-[var(--surface-subtle)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                        Email Address
                      </label>
                      <input
                        type="email"
                        disabled={!editing}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="cf-input disabled:opacity-70 disabled:bg-[var(--surface-subtle)]"
                      />
                    </div>
                  </div>

                  {editing && (
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                        <Lock size={13} /> New Password (leave blank to keep current)
                      </label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="cf-input"
                      />
                    </div>
                  )}

                  {editing && (
                    <div className="pt-4 border-t border-[var(--border-color)] flex justify-end">
                      <Button type="submit" variant="primary" loading={saving}>
                        <Check size={16} /> Save Changes
                      </Button>
                    </div>
                  )}
                </form>

                {!editing && (
                  <div className="mt-8 rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-4 flex items-start gap-3">
                    <Shield size={18} className="text-[#02324D] dark:text-sky-300 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-[var(--text-primary)]">
                        Institutional Data Privacy
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                        Your profile details are used solely for KIET CampusFlow
                        service queues, appointments, and notifications. Contact
                        campus administration for account deactivation requests.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Motion.div>
      </main>
    </div>
  );
}
