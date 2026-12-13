import { useState, useMemo, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { 
  Users, 
  Building2, 
  Laptop, 
  Clock, 
  Search, 
  MapPin, 
  RotateCcw,
  Check,
  List,
  LayoutGrid,
  ShieldCheck,
  Award,
  X,
  UserCheck,
  UserPlus,
  Pencil
} from "lucide-react";
import { PageHeader, Card, Button, Input, STICKY_ACTION_TH, STICKY_ACTION_TD } from "../components/ui";
import { HorizontalBarChart } from "../components/Charts";
import {
  useStaffStore,
  STAFF_DEPARTMENTS,
  SHIFT_PRESETS,
  type StaffMember,
  type StaffDepartment,
} from "../store/useStaffStore";
import { useAuthStore } from "../store/useAuthStore";
import { usePermissionsStore } from "../store/usePermissionsStore";
import { useLiveTime } from "../utils/useLiveTime";
import { resolveStaffFloorStatus, type FloorStatus } from "../utils/shiftStatus";

const getFloorStatusMeta = (status: FloorStatus) => {
  switch (status) {
    case "present":
      return {
        label: "On Floor",
        dotClass: "bg-emerald-500 animate-pulse",
        textClass: "text-slate-800 dark:text-stone-200",
      };
    case "remote":
      return {
        label: "Remote / Field Duty",
        dotClass: "bg-amber-500",
        textClass: "text-slate-800 dark:text-stone-200",
      };
    case "leave":
      return {
        label: "On Leave / Off Floor",
        dotClass: "bg-rose-500",
        textClass: "text-slate-800 dark:text-stone-200",
      };
    case "off_shift":
      return {
        label: "Off Shift",
        dotClass: "bg-slate-400 dark:bg-stone-500",
        textClass: "text-slate-500 dark:text-stone-400",
      };
  }
};

const STATUS_SORT_PRIORITY: Record<FloorStatus, number> = {
  present: 0,
  remote: 1,
  leave: 2,
  off_shift: 3,
};

interface ProfileFormState {
  name: string;
  employeeId: string;
  role: string;
  department: StaffDepartment;
  shiftPreset: string;
  customShift: string;
  workCenter: string;
  location: string;
  tenure: string;
  badge: "" | "You" | "Part-time" | "Contractor";
  certificationsText: string;
  skillsText: string;
}

function buildProfileForm(member: StaffMember): ProfileFormState {
  const isPreset = (SHIFT_PRESETS as readonly string[]).includes(member.shift);
  return {
    name: member.name,
    employeeId: member.employeeId,
    role: member.role,
    department: member.department,
    shiftPreset: isPreset ? member.shift : "__custom__",
    customShift: member.shift,
    workCenter: member.workCenter,
    location: member.location,
    tenure: member.tenure,
    badge: member.badge ?? "",
    certificationsText: member.certifications.join(", "),
    skillsText: member.skills.join(", "),
  };
}

type StaffTab = "all" | "present" | "shift1" | "shift2" | "shift3" | "offfloor";
const VALID_STAFF_TABS: ReadonlySet<string> = new Set([
  "all",
  "present",
  "shift1",
  "shift2",
  "shift3",
  "offfloor",
]);

function buildEmptyProfileForm(): ProfileFormState {
  return {
    name: "",
    employeeId: "",
    role: "",
    department: STAFF_DEPARTMENTS[0],
    shiftPreset: SHIFT_PRESETS[0],
    customShift: "",
    workCenter: "",
    location: "",
    tenure: "0.1 yrs",
    badge: "",
    certificationsText: "",
    skillsText: "",
  };
}

function parseProfileForm(
  form: ProfileFormState,
  existingStaff: StaffMember[],
  excludeMemberId?: string
): { error: string } | {
  data: {
    name: string;
    employeeId: string;
    role: string;
    department: StaffDepartment;
    shift: string;
    workCenter: string;
    location: string;
    tenure: string;
    badge: StaffMember["badge"];
    certifications: string[];
    skills: string[];
  };
} {
  const effectiveShift =
    form.shiftPreset === "__custom__" ? form.customShift.trim() : form.shiftPreset;
  const cleanName = form.name.trim();
  const cleanEmployeeId = form.employeeId.trim();
  const cleanRole = form.role.trim();
  const cleanWorkCenter = form.workCenter.trim();
  const cleanLocation = form.location.trim();
  const cleanTenure = form.tenure.trim();

  if (
    !cleanName ||
    !cleanEmployeeId ||
    !cleanRole ||
    !cleanWorkCenter ||
    !effectiveShift ||
    !cleanLocation ||
    !cleanTenure
  ) {
    return {
      error: "Name, Employee ID, Role, Work Center, Shift, Location, and Tenure are required.",
    };
  }

  const normalizedId = cleanEmployeeId.toLowerCase();
  const duplicate = existingStaff.some(
    (m) => m.id !== excludeMemberId && m.employeeId.trim().toLowerCase() === normalizedId
  );
  if (duplicate) {
    return { error: `Employee ID "${cleanEmployeeId}" is already assigned to another staff member.` };
  }

  const parseTags = (raw: string) =>
    raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

  return {
    data: {
      name: cleanName,
      employeeId: cleanEmployeeId,
      role: cleanRole,
      department: form.department,
      shift: effectiveShift,
      workCenter: cleanWorkCenter,
      location: cleanLocation,
      tenure: cleanTenure,
      badge: form.badge || undefined,
      certifications: parseTags(form.certificationsText),
      skills: parseTags(form.skillsText),
    },
  };
}

function StaffProfileFields({
  form,
  onChange,
  error,
}: {
  form: ProfileFormState;
  onChange: (next: ProfileFormState) => void;
  error: string | null;
}) {
  return (
    <>
      {error && (
        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
            Full Name
          </label>
          <Input
            value={form.name}
            onChange={(e) => onChange({ ...form, name: e.target.value })}
            placeholder="Full Name"
            className="text-xs py-1.5"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
            Employee ID
          </label>
          <Input
            value={form.employeeId}
            onChange={(e) => onChange({ ...form, employeeId: e.target.value })}
            placeholder="PMI-XXX-000"
            className="text-xs py-1.5 font-mono"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
            Role / Job Title
          </label>
          <Input
            value={form.role}
            onChange={(e) => onChange({ ...form, role: e.target.value })}
            placeholder="Role / Position"
            className="text-xs py-1.5"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
            Department
          </label>
          <select
            value={form.department}
            onChange={(e) =>
              onChange({
                ...form,
                department: e.target.value as StaffDepartment,
              })
            }
            className="w-full px-3 py-1.5 text-xs font-medium bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-slate-400"
          >
            {STAFF_DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
            Shift Schedule
          </label>
          <select
            value={form.shiftPreset}
            onChange={(e) => onChange({ ...form, shiftPreset: e.target.value })}
            className="w-full px-3 py-1.5 text-xs font-medium bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-slate-400"
          >
            {SHIFT_PRESETS.map((preset) => (
              <option key={preset} value={preset}>
                {preset}
              </option>
            ))}
            <option value="__custom__">Custom Schedule...</option>
          </select>
          {form.shiftPreset === "__custom__" && (
            <Input
              value={form.customShift}
              onChange={(e) => onChange({ ...form, customShift: e.target.value })}
              placeholder="e.g. Shift 1 (07:00 – 15:30 WIB)"
              className="text-xs py-1.5 mt-1"
            />
          )}
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
            Work Center / Station
          </label>
          <Input
            value={form.workCenter}
            onChange={(e) => onChange({ ...form, workCenter: e.target.value })}
            placeholder="Work Center"
            className="text-xs py-1.5"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
            Facility Location
          </label>
          <Input
            value={form.location}
            onChange={(e) => onChange({ ...form, location: e.target.value })}
            placeholder="Plant / Bay Location"
            className="text-xs py-1.5"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
              Tenure
            </label>
            <Input
              value={form.tenure}
              onChange={(e) => onChange({ ...form, tenure: e.target.value })}
              placeholder="e.g. 3.5 yrs"
              className="text-xs py-1.5"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
              Badge
            </label>
            <select
              value={form.badge}
              onChange={(e) =>
                onChange({
                  ...form,
                  badge: e.target.value as ProfileFormState["badge"],
                })
              }
              className="w-full px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-slate-400"
            >
              <option value="">None</option>
              <option value="You">You</option>
              <option value="Part-time">Part-time</option>
              <option value="Contractor">Contractor</option>
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
          Safety Licenses & Certifications (comma-separated)
        </label>
        <Input
          value={form.certificationsText}
          onChange={(e) => onChange({ ...form, certificationsText: e.target.value })}
          placeholder="ISO 9001 Lead Auditor, Six Sigma Green Belt"
          className="text-xs py-1.5"
        />
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
          Technical Competencies & Skills (comma-separated)
        </label>
        <Input
          value={form.skillsText}
          onChange={(e) => onChange({ ...form, skillsText: e.target.value })}
          placeholder="CNC Tube Bending, Line Balancing"
          className="text-xs py-1.5"
        />
      </div>
    </>
  );
}

export function Staff() {
  const { user } = useAuthStore();
  const { canEdit } = usePermissionsStore();
  const canEditStaff = canEdit(user?.role, "Staff & Shifts");
  const { staff, addStaff, updateStatus, updateProfile, syncCurrentUser, resetStaff } = useStaffStore();
  const { time } = useLiveTime();
  const minuteKey = Math.floor(time.getTime() / 60000);
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab: StaffTab =
    tabParam && VALID_STAFF_TABS.has(tabParam) ? (tabParam as StaffTab) : "all";
  const setActiveTab = (tab: StaffTab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === "all") next.delete("tab");
    else next.set("tab", tab);
    setSearchParams(next, { replace: true });
  };
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState<string>("Everyone");
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [viewingProfile, setViewingProfile] = useState<StaffMember | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState<ProfileFormState | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [addStaffOpen, setAddStaffOpen] = useState(false);
  const [newStaffForm, setNewStaffForm] = useState<ProfileFormState>(() => buildEmptyProfileForm());
  const [newStaffError, setNewStaffError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Synchronize current logged-in user so 'st-1' reflects their real name
  useEffect(() => {
    if (user?.name) {
      syncCurrentUser(user.name, user.role);
    }
  }, [user?.name, user?.role, syncCurrentUser]);

  const showToast = (msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const departments = ["Everyone", ...STAFF_DEPARTMENTS];

  const resolvedStaff = useMemo(() => {
    const now = new Date(minuteKey * 60000);
    return staff.map((member) => {
      const resolved = resolveStaffFloorStatus(member, now);
      return {
        ...member,
        status: resolved.status,
        statusText: resolved.statusText,
      };
    });
  }, [staff, minuteKey]);

  const resolvedEditingMember = useMemo(() => {
    if (!editingMember) return null;
    return resolvedStaff.find((m) => m.id === editingMember.id) ?? editingMember;
  }, [editingMember, resolvedStaff]);

  const resolvedViewingProfile = useMemo(() => {
    if (!viewingProfile) return null;
    return resolvedStaff.find((m) => m.id === viewingProfile.id) ?? viewingProfile;
  }, [viewingProfile, resolvedStaff]);

  const openProfileModal = (member: StaffMember) => {
    setViewingProfile(member);
    setIsEditingProfile(false);
    setProfileForm(buildProfileForm(member));
    setProfileError(null);
  };

  const closeProfileModal = () => {
    setViewingProfile(null);
    setIsEditingProfile(false);
    setProfileForm(null);
    setProfileError(null);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedViewingProfile || !profileForm) return;

    const parsed = parseProfileForm(profileForm, staff, resolvedViewingProfile.id);
    if ("error" in parsed) {
      setProfileError(parsed.error);
      return;
    }

    updateProfile(resolvedViewingProfile.id, parsed.data);

    setIsEditingProfile(false);
    setProfileError(null);
    showToast(`Profile updated for ${parsed.data.name}.`);
  };

  const openAddStaffModal = () => {
    setNewStaffForm(buildEmptyProfileForm());
    setNewStaffError(null);
    setAddStaffOpen(true);
  };

  const handleCreateStaff = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseProfileForm(newStaffForm, staff);
    if ("error" in parsed) {
      setNewStaffError(parsed.error);
      return;
    }

    const created = addStaff(parsed.data);
    setAddStaffOpen(false);
    setNewStaffError(null);
    showToast(`Added ${created.name} (${created.employeeId}) to workforce directory.`);
  };

  const filteredStaff = useMemo(() => {
    return resolvedStaff
      .filter((member) => {
        // Sub-tab filter
        if (activeTab === "present" && member.status !== "present") return false;
        if (activeTab === "shift1" && !member.shift.includes("Shift 1")) return false;
        if (activeTab === "shift2" && !member.shift.includes("Shift 2")) return false;
        if (activeTab === "shift3" && !member.shift.includes("Shift 3")) return false;
        if (activeTab === "offfloor" && member.status === "present") return false;

        // Department filter
        const matchDept = selectedDept === "Everyone" || member.department === selectedDept;

        // Search query
        const query = searchQuery.toLowerCase().trim();
        if (!query) return matchDept;

        const matchSearch =
          member.name.toLowerCase().includes(query) ||
          member.employeeId.toLowerCase().includes(query) ||
          member.role.toLowerCase().includes(query) ||
          member.department.toLowerCase().includes(query) ||
          member.workCenter.toLowerCase().includes(query) ||
          member.skills.some((s) => s.toLowerCase().includes(query)) ||
          (member.certifications && member.certifications.some((c) => c.toLowerCase().includes(query)));

        return matchDept && matchSearch;
      })
      .sort((a, b) => STATUS_SORT_PRIORITY[a.status] - STATUS_SORT_PRIORITY[b.status]);
  }, [resolvedStaff, activeTab, selectedDept, searchQuery]);

  // Aggregate metrics
  const total = resolvedStaff.length;
  const presentCount = resolvedStaff.filter((m) => m.status === "present").length;
  const remoteCount = resolvedStaff.filter((m) => m.status === "remote").length;
  const leaveCount = resolvedStaff.filter((m) => m.status === "leave").length;
  const offShiftCount = resolvedStaff.filter((m) => m.status === "off_shift").length;
  const offFloorCount = offShiftCount + remoteCount + leaveCount;
  const shift1Count = resolvedStaff.filter((m) => m.shift.includes("Shift 1")).length;
  const shift2Count = resolvedStaff.filter((m) => m.shift.includes("Shift 2")).length;
  const shift3Count = resolvedStaff.filter((m) => m.shift.includes("Shift 3")).length;
  const generalShiftCount = resolvedStaff.filter((m) => m.shift.includes("General Shift")).length;
  const attendanceRate = total > 0 ? Math.round((presentCount / total) * 100) : 0;

  const getDeptColor = (dept: string) => {
    switch (dept) {
      case "AC Manufacturing":
        return "bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/80";
      case "Refrigerator Line":
        return "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/80";
      case "Washing Machine Line":
        return "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80";
      case "Display & TV Line":
        return "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/80";
      case "Quality Assurance":
        return "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800/80";
      case "Warehouse & Logistics":
        return "bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700";
      case "Procurement & Sourcing":
        return "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/80";
      case "Plant Engineering":
        return "bg-yellow-50 dark:bg-yellow-950/60 text-yellow-800 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800/80";
      case "Plant Operations":
        return "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/80";
      default:
        return "bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700";
    }
  };

  const getDeptDot = (dept: string) => {
    switch (dept) {
      case "AC Manufacturing":
        return "bg-sky-500";
      case "Refrigerator Line":
        return "bg-amber-500";
      case "Washing Machine Line":
        return "bg-emerald-500";
      case "Display & TV Line":
        return "bg-purple-500";
      case "Quality Assurance":
        return "bg-teal-500";
      case "Warehouse & Logistics":
        return "bg-stone-500";
      case "Procurement & Sourcing":
        return "bg-rose-500";
      case "Plant Engineering":
        return "bg-yellow-500";
      case "Plant Operations":
        return "bg-blue-500";
      default:
        return "bg-slate-700";
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Top Header: Title & Actions ── */}
      <PageHeader
        title="Workforce Directory & Shift Operations"
        description="Monitor staff attendance, shift assignments, active shop-floor work centers, and technical competencies."
        action={
          canEditStaff ? (
            <div className="flex items-center flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={resetStaff}
                className="gap-1.5 text-xs font-semibold"
                title="Reset roster to factory defaults"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Roster</span>
              </Button>

              <Button
                variant="secondary"
                onClick={() => setEditingMember(resolvedStaff[0])}
                className="gap-1.5 text-xs font-semibold"
              >
                <UserCheck className="w-4 h-4" />
                <span>Update Attendance</span>
              </Button>

              <Button
                variant="primary"
                onClick={openAddStaffModal}
                className="gap-1.5 text-xs font-semibold"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Staff</span>
              </Button>
            </div>
          ) : null
        }
      />

      {/* ── 4 Hero KPI Cards (Unified Industrial Design) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Active Workforce */}
        <Card className="p-5 flex flex-col justify-between h-32 border-l-4 border-l-slate-800 dark:border-l-stone-400">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-stone-400">
            <span>Total Active Workforce</span>
            <Users className="w-4 h-4 text-slate-400 dark:text-stone-500" />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-bold font-mono tracking-tight text-slate-900 dark:text-stone-100">
              {total}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-1 font-medium">
              9 Departments · 6 Active Work Centers
            </p>
          </div>
        </Card>

        {/* Card 2: On Floor Today */}
        <Card className="p-5 flex flex-col justify-between h-32 border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <span className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  presentCount > 0 ? "bg-emerald-500 animate-pulse" : "bg-slate-400 dark:bg-stone-500"
                }`}
              />
              On Floor Today
            </span>
            <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-bold font-mono tracking-tight text-slate-900 dark:text-stone-100">
              {presentCount}
            </div>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-semibold">
              {attendanceRate}% Shop-floor operational coverage
            </p>
          </div>
        </Card>

        {/* Card 3: 24h 3-Shift Distribution */}
        <Card className="p-5 flex flex-col justify-between h-32 border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between text-xs font-semibold text-blue-700 dark:text-blue-400">
            <span>24h Shift Manning</span>
            <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold font-mono tracking-tight text-slate-900 dark:text-stone-100">
              {shift1Count} <span className="text-xs font-normal text-slate-500 dark:text-stone-400">S1</span>
              {" · "}
              {shift2Count} <span className="text-xs font-normal text-slate-500 dark:text-stone-400">S2</span>
              {" · "}
              {shift3Count} <span className="text-xs font-normal text-slate-500 dark:text-stone-400">S3</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-1 font-medium">
              3-Shift 24h cycle · {generalShiftCount} General (08:00)
            </p>
          </div>
        </Card>

        {/* Card 4: Off Floor / Off Shift / Away */}
        <Card className="p-5 flex flex-col justify-between h-32 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700 dark:text-amber-400">
            <span>Off Floor / Off Shift</span>
            <Laptop className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-bold font-mono tracking-tight text-slate-900 dark:text-stone-100">
              {offFloorCount}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-1 font-medium">
              {offShiftCount} Off Shift · {remoteCount} Field · {leaveCount} Leave
            </p>
          </div>
        </Card>
      </div>

      {/* ── Workforce Analytics Charts (Department & Live Shift Status) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300">
              Headcount by Department
            </h2>
            <span className="text-[11px] font-mono text-slate-400 dark:text-stone-500">
              {STAFF_DEPARTMENTS.length} departments
            </span>
          </div>
          <HorizontalBarChart
            ariaLabel="Workforce headcount by department"
            defaultColor="#2563EB"
            items={STAFF_DEPARTMENTS.map((dept) => {
              const count = resolvedStaff.filter((m) => m.department === dept).length;
              return {
                label: dept,
                value: count,
                maxValue: total,
                formattedValue: `${count}`,
                secondaryLabel: total > 0 ? `(${Math.round((count / total) * 100)}%)` : undefined,
              };
            }).filter((item) => item.value > 0)}
          />
        </Card>

        <Card className="p-5 space-y-4">
          {(() => {
            const wcCounts = new Map<string, number>();
            for (const m of resolvedStaff) {
              const wc = (m.workCenter || "Unassigned").trim();
              wcCounts.set(wc, (wcCounts.get(wc) || 0) + 1);
            }
            const wcItems = Array.from(wcCounts.entries())
              .sort((a, b) => b[1] - a[1])
              .slice(0, 8)
              .map(([wc, count]) => ({
                label: wc,
                value: count,
                maxValue: total,
                formattedValue: `${count}`,
                secondaryLabel: total > 0 ? `(${Math.round((count / total) * 100)}%)` : undefined,
              }));
            return (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300">
                    Headcount by Work Center
                  </h2>
                  <span className="text-[11px] font-mono text-slate-400 dark:text-stone-500">
                    {wcCounts.size} work centers
                  </span>
                </div>
                <HorizontalBarChart
                  ariaLabel="Workforce headcount by work center"
                  defaultColor="#059669"
                  items={wcItems}
                />
              </>
            );
          })()}
        </Card>
      </div>

      {/* ── Filter & Search Section ── */}
      <div className="space-y-3">
        {/* Top Controls: Tabs & View Toggle */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          
          {/* Status Sub-Navigation Pills */}
          <div className="flex items-center p-1 bg-stone-100 dark:bg-stone-900 rounded-full border border-stone-200/80 dark:border-stone-800 shadow-2xs w-fit overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "all"
                  ? "bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-xs font-bold border border-transparent dark:border-stone-700"
                  : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              All Personnel ({total})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("present")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === "present"
                  ? "bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-xs font-bold border border-transparent dark:border-stone-700"
                  : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>On Floor ({presentCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("shift1")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "shift1"
                  ? "bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-xs font-bold border border-transparent dark:border-stone-700"
                  : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Shift 1 Morning ({shift1Count})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("shift2")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "shift2"
                  ? "bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-xs font-bold border border-transparent dark:border-stone-700"
                  : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Shift 2 Afternoon ({shift2Count})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("shift3")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "shift3"
                  ? "bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-xs font-bold border border-transparent dark:border-stone-700"
                  : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Shift 3 Night ({shift3Count})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("offfloor")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "offfloor"
                  ? "bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-xs font-bold border border-transparent dark:border-stone-700"
                  : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Off Floor / Away ({offFloorCount})
            </button>
          </div>

          {/* Right: Search + View Mode Switcher */}
          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-stone-500" />
              <Input
                type="text"
                placeholder="Search name, Employee ID, work center, skills..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-1.5 rounded-full text-xs"
              />
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center p-1 bg-stone-100 dark:bg-stone-900 rounded-full border border-stone-200/80 dark:border-stone-800 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`p-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === "table"
                    ? "bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white"
                }`}
                title="Table View (Detailed)"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`p-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === "cards"
                    ? "bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white"
                }`}
                title="Grid View (Personnel Cards)"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Department Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-medium no-scrollbar">
          {departments.map((dept) => {
            const count =
              dept === "Everyone"
                ? total
                : staff.filter((m) => m.department === dept).length;
            const isActive = selectedDept === dept;
            return (
              <button
                key={dept}
                onClick={() => setSelectedDept(dept)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full whitespace-nowrap transition-all cursor-pointer text-xs ${
                  isActive
                    ? "brand-bg shadow-xs font-semibold"
                    : "bg-white dark:bg-stone-800 text-slate-600 dark:text-stone-300 border border-stone-200/80 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-700"
                }`}
              >
                {dept !== "Everyone" && (
                  <span className={`w-1.5 h-1.5 rounded-full ${getDeptDot(dept)}`} />
                )}
                <span>{dept}</span>
                <span
                  className={`text-[10px] px-1 rounded-full ${
                    isActive ? "brand-chip" : "text-slate-400 dark:text-stone-400"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── VIEW 1: TABLE VIEW (Dense, High-Clarity Industrial Roster) ── */}
      {viewMode === "table" && (
        <Card className="rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-2xs overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-sm text-left text-slate-800 dark:text-stone-200">
              <thead>
                <tr className="border-b border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 text-slate-600 dark:text-stone-400 text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                  <th className="py-2.5 px-2.5">Staff Member</th>
                  <th className="py-2.5 px-2.5">Department & Work Center</th>
                  <th className="py-2.5 px-2.5">Shift Schedule</th>
                  <th className="py-2.5 px-2.5">Floor Status</th>
                  <th className="py-2.5 px-2.5">Competencies</th>
                  <th className={`py-2.5 px-2.5 text-center ${STICKY_ACTION_TH}`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800/60 text-xs">
                {filteredStaff.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-slate-400 dark:text-stone-500 italic">
                      No personnel match the selected criteria.
                    </td>
                  </tr>
                ) : (
                  filteredStaff.map((member) => (
                    <tr
                      key={member.id}
                      className="hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors"
                    >
                      {/* Staff Member (Avatar + Name + ID + Role + Badge) */}
                      <td className="py-2.5 px-2.5 min-w-[175px] max-w-[225px]">
                        <div 
                          className="flex items-center gap-2.5 cursor-pointer group"
                          onClick={() => openProfileModal(member)}
                        >
                          <div
                            className={`w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center font-mono shrink-0 shadow-2xs ${member.avatarBg}`}
                          >
                            {member.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-stone-100 group-hover:text-blue-600 dark:group-hover:text-amber-400 transition-colors">
                                {member.name}
                              </span>
                              {member.badge && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full brand-bg whitespace-nowrap">
                                  {member.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-stone-400 font-medium leading-snug">
                              <span className="font-mono font-bold text-slate-600 dark:text-stone-300">{member.employeeId}</span> · {member.role}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Department & Work Center */}
                      <td className="py-2.5 px-2.5 min-w-[165px] max-w-[215px]">
                        <div className="space-y-1">
                          <span className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${getDeptColor(member.department)}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${getDeptDot(member.department)}`} />
                            <span>{member.department}</span>
                          </span>
                          <div className="font-medium text-slate-800 dark:text-stone-200 text-xs leading-snug">
                            {member.workCenter}
                          </div>
                          <span className="text-[10px] text-slate-400 dark:text-stone-500 block">
                            {member.location}
                          </span>
                        </div>
                      </td>

                      {/* Shift Schedule */}
                      <td className="py-2.5 px-2.5 min-w-[130px] max-w-[165px]">
                        <div className="flex items-start gap-1.5 text-slate-700 dark:text-stone-300 font-medium leading-snug">
                          <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0 mt-0.5" />
                          <span>{member.shift}</span>
                        </div>
                      </td>

                      {/* Floor Status */}
                      <td className="py-2.5 px-2.5 min-w-[120px] max-w-[155px]">
                        {(() => {
                          const statusMeta = getFloorStatusMeta(member.status);
                          return (
                            <div className="flex items-start gap-2">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 mt-1 ${statusMeta.dotClass}`}
                              />
                              <div>
                                <span className={`font-semibold text-xs block whitespace-nowrap ${statusMeta.textClass}`}>
                                  {statusMeta.label}
                                </span>
                                <span className="text-[10px] text-slate-400 dark:text-stone-500 leading-snug block">
                                  {member.statusText}
                                </span>
                              </div>
                            </div>
                          );
                        })()}
                      </td>

                      {/* Certifications & Competencies */}
                      <td className="py-2.5 px-2.5 max-w-[190px]">
                        <div className="flex flex-wrap gap-1">
                          {member.certifications && member.certifications.slice(0, 1).map((cert) => (
                            <span
                              key={cert}
                              className="inline-flex items-center gap-1 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/80"
                            >
                              <Award className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400 shrink-0" />
                              <span>{cert}</span>
                            </span>
                          ))}
                          {member.skills.slice(0, 2).map((skill) => (
                            <span
                              key={skill}
                              className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-slate-600 dark:text-stone-300 border border-stone-200/60 dark:border-stone-700/60"
                            >
                              {skill}
                            </span>
                          ))}
                          {member.skills.length > 2 && (
                            <span className="text-[9px] text-slate-400 dark:text-stone-500 px-1 py-0.5">
                              +{member.skills.length - 2}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className={`py-2.5 px-2.5 text-center ${STICKY_ACTION_TD}`}>
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openProfileModal(member)}
                            className="px-2.5 py-1 text-[11px] font-medium rounded-full text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                          >
                            Details
                          </button>
                          {canEditStaff && (
                            <button
                              type="button"
                              onClick={() => setEditingMember(member)}
                              className="px-2.5 py-1 rounded-full brand-btn text-[11px] font-semibold transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                            >
                              Update
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ── VIEW 2: CARDS GRID (Spacious, Structured Profiles) ── */}
      {viewMode === "cards" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredStaff.map((member) => {
            const statusMeta = getFloorStatusMeta(member.status);
            return (
            <Card
              key={member.id}
              className="p-5 flex flex-col justify-between hover:border-slate-300 dark:hover:border-stone-600 transition-all hover:shadow-xs group relative"
            >
              <div>
                {/* Header: Avatar, Name, Employee ID, Status */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div
                        className={`w-11 h-11 rounded-full font-bold text-sm flex items-center justify-center font-mono shrink-0 shadow-2xs ${member.avatarBg}`}
                      >
                        {member.initials}
                      </div>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-stone-900 ${statusMeta.dotClass}`}
                        title={`${statusMeta.label} · ${member.statusText}`}
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 
                          onClick={() => openProfileModal(member)}
                          className="text-sm font-bold text-slate-900 dark:text-stone-100 group-hover:text-blue-600 dark:group-hover:text-amber-400 transition-colors cursor-pointer"
                        >
                          {member.name}
                        </h3>
                        {member.badge && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full brand-bg">
                            {member.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-stone-400 font-medium">
                        {member.role}
                      </p>
                    </div>
                  </div>

                  <span className="font-mono text-[10px] font-bold text-slate-400 dark:text-stone-500 shrink-0">
                    {member.employeeId}
                  </span>
                </div>

                {/* Department & Shift Badges */}
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getDeptColor(
                      member.department
                    )}`}
                  >
                    {member.department}
                  </span>
                  <span className="text-[10px] font-medium text-slate-500 dark:text-stone-400 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>{member.shift}</span>
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-stone-400 flex items-center gap-1">
                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                    <span>{statusMeta.label}</span>
                  </span>
                </div>

                {/* Work Center Assignment Block */}
                <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-900/80 border border-stone-200/70 dark:border-stone-800/80 mb-3 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-stone-500 uppercase tracking-wider block">
                    Station / Work Center
                  </span>
                  <div className="text-xs font-semibold text-slate-800 dark:text-stone-200">
                    {member.workCenter}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-stone-400 flex items-center gap-1">
                    <MapPin className="w-2.5 h-2.5" />
                    <span>{member.location}</span>
                  </div>
                </div>

                {/* Certifications (if any) */}
                {member.certifications && member.certifications.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap gap-1">
                    {member.certifications.map((cert) => (
                      <span
                        key={cert}
                        className="inline-flex items-center gap-1 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/80"
                      >
                        <ShieldCheck className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                        <span>{cert}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Skills Chips */}
                <div className="flex flex-wrap gap-1">
                  {member.skills.map((skill) => (
                    <span
                      key={skill}
                      className="text-[9px] font-medium px-1.5 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-slate-600 dark:text-stone-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Card Footer: Tenure & Status Action */}
              <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-xs">
                <span className="text-[10px] font-mono text-slate-400 dark:text-stone-500">
                  Tenure: {member.tenure}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openProfileModal(member)}
                    className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 transition-colors cursor-pointer"
                  >
                    Details
                  </button>
                  {canEditStaff && (
                    <button
                      type="button"
                      onClick={() => setEditingMember(member)}
                      className="px-3 py-1 rounded-full brand-btn text-[11px] font-semibold transition-colors shadow-2xs cursor-pointer"
                    >
                      Update
                    </button>
                  )}
                </div>
              </div>
            </Card>
            );
          })}
        </div>
      )}

      {/* ── Toast Notification ── */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 bg-slate-900 dark:bg-stone-800 text-white rounded-2xl shadow-xl text-xs font-semibold border border-stone-700 animate-in slide-in-from-bottom-3 duration-200">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ── Modal 1: Quick Attendance Status Modal ── */}
      {resolvedEditingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#18181B] rounded-2xl p-6 max-w-md w-full border border-stone-200 dark:border-stone-800 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
            
            {/* Header with Close */}
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-stone-100 text-base">
                  Update Floor Attendance
                </h3>
                <p className="text-xs text-slate-500 dark:text-stone-400">
                  Update plant floor status & active shift deployment
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Employee Selector Dropdown */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide flex items-center justify-between">
                <span>Select Personnel</span>
                <span className="text-[10px] text-slate-400 font-normal">({resolvedStaff.length} staff rostered)</span>
              </label>
              <select
                value={resolvedEditingMember.id}
                onChange={(e) => {
                  const found = resolvedStaff.find((m) => m.id === e.target.value);
                  if (found) setEditingMember(found);
                }}
                className="w-full px-3 py-2 text-xs font-semibold bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-slate-400 cursor-pointer"
              >
                {resolvedStaff.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.employeeId} · {m.name} — {m.role} ({m.department})
                  </option>
                ))}
              </select>
            </div>

            {/* Currently Selected Employee Card Preview */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800">
              <div
                className={`w-11 h-11 rounded-full font-bold text-sm flex items-center justify-center font-mono shrink-0 shadow-2xs ${resolvedEditingMember.avatarBg}`}
              >
                {resolvedEditingMember.initials}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h4 className="font-bold text-slate-900 dark:text-stone-100 text-sm truncate">
                    {resolvedEditingMember.name}
                  </h4>
                  {resolvedEditingMember.badge && (
                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full brand-bg">
                      {resolvedEditingMember.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-stone-400 truncate">
                  {resolvedEditingMember.role} · {resolvedEditingMember.workCenter}
                </p>
                <p className="text-[10px] text-slate-400 dark:text-stone-500">
                  {resolvedEditingMember.shift} · {resolvedEditingMember.statusText}
                </p>
              </div>
            </div>

            {/* 4 Status Buttons */}
            <div className="space-y-2 pt-1">
              <label className="text-xs font-bold text-slate-700 dark:text-stone-300 uppercase tracking-wide">
                Set Real-Time Floor Status:
              </label>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    updateStatus(resolvedEditingMember.id, "present");
                    showToast(`${resolvedEditingMember.name} status updated to: On Plant Floor.`);
                    setEditingMember(null);
                  }}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    resolvedEditingMember.status === "present"
                      ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 shadow-2xs"
                      : "bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-slate-700 dark:text-stone-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <div className="text-left">
                      <span className="block font-bold">In the Building (On Plant Floor)</span>
                      <span className="text-[10px] font-normal text-slate-500 dark:text-stone-400">Stationed at {resolvedEditingMember.workCenter}</span>
                    </div>
                  </div>
                  {resolvedEditingMember.status === "present" && (
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    updateStatus(resolvedEditingMember.id, "remote");
                    showToast(`${resolvedEditingMember.name} status updated to: Remote / Field Duty.`);
                    setEditingMember(null);
                  }}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    resolvedEditingMember.status === "remote"
                      ? "bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 shadow-2xs"
                      : "bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-slate-700 dark:text-stone-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    <div className="text-left">
                      <span className="block font-bold">Working Remotely / Field Duty</span>
                      <span className="text-[10px] font-normal text-slate-500 dark:text-stone-400">Supplier audit, logistics transit, or remote task</span>
                    </div>
                  </div>
                  {resolvedEditingMember.status === "remote" && (
                    <Check className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    updateStatus(resolvedEditingMember.id, "leave");
                    showToast(`${resolvedEditingMember.name} status updated to: On Leave / Off Floor.`);
                    setEditingMember(null);
                  }}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    resolvedEditingMember.status === "leave"
                      ? "bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200 shadow-2xs"
                      : "bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-slate-700 dark:text-stone-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    <div className="text-left">
                      <span className="block font-bold">On Leave / Off Floor (Excused Absence)</span>
                      <span className="text-[10px] font-normal text-slate-500 dark:text-stone-400">Excused shift absence with backup reassigned</span>
                    </div>
                  </div>
                  {resolvedEditingMember.status === "leave" && (
                    <Check className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    updateStatus(resolvedEditingMember.id, "off_shift");
                    showToast(`${resolvedEditingMember.name} status updated to: Off Shift.`);
                    setEditingMember(null);
                  }}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    resolvedEditingMember.status === "off_shift"
                      ? "bg-stone-100 dark:bg-stone-800 border-stone-300 dark:border-stone-600 text-slate-900 dark:text-stone-100 shadow-2xs"
                      : "bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-slate-700 dark:text-stone-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-400 dark:bg-stone-500" />
                    <div className="text-left">
                      <span className="block font-bold">Off Shift / Clocked Out</span>
                      <span className="text-[10px] font-normal text-slate-500 dark:text-stone-400">Shift ended or manually clocked off floor</span>
                    </div>
                  </div>
                  {resolvedEditingMember.status === "off_shift" && (
                    <Check className="w-4 h-4 text-slate-600 dark:text-stone-300" />
                  )}
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                variant="secondary"
                onClick={() => setEditingMember(null)}
                className="text-xs"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal 2: Detailed Staff Profile Modal (View & Edit) ── */}
      {resolvedViewingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#18181B] rounded-2xl p-6 max-w-xl w-full max-h-[90vh] overflow-y-auto border border-stone-200 dark:border-stone-800 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-full font-bold text-sm flex items-center justify-center font-mono shrink-0 shadow-2xs ${resolvedViewingProfile.avatarBg}`}
                >
                  {resolvedViewingProfile.initials}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="font-bold text-slate-900 dark:text-stone-100 text-base">
                      {resolvedViewingProfile.name}
                    </h3>
                    <span className="font-mono text-xs font-bold text-slate-500 dark:text-stone-400">
                      ({resolvedViewingProfile.employeeId})
                    </span>
                    {resolvedViewingProfile.badge && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full brand-bg">
                        {resolvedViewingProfile.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-stone-400 font-medium">
                    {resolvedViewingProfile.role}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeProfileModal}
                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 p-1 rounded-lg"
                aria-label="Close profile modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isEditingProfile && canEditStaff && profileForm ? (
              <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
                <StaffProfileFields
                  form={profileForm}
                  onChange={setProfileForm}
                  error={profileError}
                />

                <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setIsEditingProfile(false);
                      setProfileForm(buildProfileForm(resolvedViewingProfile));
                      setProfileError(null);
                    }}
                    className="text-xs font-semibold"
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" className="gap-1.5 text-xs font-semibold">
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Changes</span>
                  </Button>
                </div>
              </form>
            ) : (
              <>
                {/* Profile Grid Info */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/60 dark:border-stone-800/80 space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 dark:text-stone-500 uppercase tracking-wider block">
                      Department
                    </span>
                    <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getDeptColor(resolvedViewingProfile.department)}`}>
                      {resolvedViewingProfile.department}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/60 dark:border-stone-800/80 space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 dark:text-stone-500 uppercase tracking-wider block">
                      Shift Hours
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-stone-200 block">
                      {resolvedViewingProfile.shift}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/60 dark:border-stone-800/80 space-y-1 col-span-2">
                    <span className="text-[10px] font-bold text-slate-400 dark:text-stone-500 uppercase tracking-wider block">
                      Assigned Work Center & Facility
                    </span>
                    <div className="font-bold text-slate-800 dark:text-stone-100 text-xs">
                      {resolvedViewingProfile.workCenter}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-stone-400 flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      <span>{resolvedViewingProfile.location} · Service Tenure: {resolvedViewingProfile.tenure}</span>
                    </div>
                  </div>
                </div>

                {/* Safety Certifications */}
                {resolvedViewingProfile.certifications && resolvedViewingProfile.certifications.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
                      Safety Licenses & Quality Certifications
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {resolvedViewingProfile.certifications.map((cert) => (
                        <span
                          key={cert}
                          className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/80"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          <span>{cert}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Technical Competencies */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wide block">
                    Technical Competencies & Machine Operations
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {resolvedViewingProfile.skills.map((skill) => (
                      <span
                        key={skill}
                        className="text-xs font-medium px-2 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-slate-700 dark:text-stone-300 border border-stone-200/80 dark:border-stone-700"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {canEditStaff && (
                      <>
                        <Button
                          variant="primary"
                          onClick={() => {
                            setProfileForm(buildProfileForm(resolvedViewingProfile));
                            setProfileError(null);
                            setIsEditingProfile(true);
                          }}
                          className="gap-1.5 text-xs font-semibold"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit Profile</span>
                        </Button>

                        <Button
                          variant="secondary"
                          onClick={() => {
                            setEditingMember(resolvedViewingProfile);
                            closeProfileModal();
                          }}
                          className="gap-1.5 text-xs font-semibold"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Update Status</span>
                        </Button>
                      </>
                    )}
                  </div>

                  <Button
                    variant="secondary"
                    onClick={closeProfileModal}
                    className="text-xs font-semibold ml-auto"
                  >
                    Close
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Modal 3: Add Staff Member Modal ── */}
      {addStaffOpen && canEditStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-staff-modal-title"
            className="bg-white dark:bg-[#18181B] border border-stone-200 dark:border-stone-800 rounded-2xl max-w-lg w-full shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between border-b border-stone-100 dark:border-stone-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full brand-bg flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="add-staff-modal-title"
                    className="font-bold text-slate-900 dark:text-white text-base"
                  >
                    Add New Staff Member
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-stone-400">
                    Register a new employee into the workforce directory and shift roster.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAddStaffOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 cursor-pointer"
                aria-label="Close add staff modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="space-y-3 text-xs">
              <StaffProfileFields
                form={newStaffForm}
                onChange={setNewStaffForm}
                error={newStaffError}
              />

              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setAddStaffOpen(false)}
                  className="text-xs font-semibold"
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" className="gap-1.5 text-xs font-semibold">
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Staff Member</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
