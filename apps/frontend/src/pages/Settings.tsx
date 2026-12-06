import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Building2, 
  ShieldCheck, 
  Bell, 
  Palette, 
  Layers, 
  Database, 
  Check, 
  RotateCcw, 
  Eye, 
  Edit3, 
  Search, 
  Plus, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Mail, 
  Sliders, 
  Download, 
  FileText, 
  Radio, 
  Lock, 
  Server, 
  Users, 
  Contact, 
  Package, 
  Factory, 
  Tag, 
  ShoppingCart, 
  Receipt, 
  BookOpen, 
  Truck, 
  Calendar, 
  Sparkles,
  X,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  UserPlus,
  ShieldAlert
} from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { ACCENT_OPTIONS, normalizeAccentColor, type AccentId } from "../constants/accent";
import {
  getSystemUsers,
  getSystemRoles,
  createSystemUser,
  updateSystemUser,
  type SystemUser,
  type SystemRole,
} from "../api/users";
import {
  getSystemIntegrations,
  updateSystemIntegration,
  testSystemIntegration,
  getIntegrationEvents,
  type SystemIntegration,
  type IntegrationEvent,
} from "../api/integrations";

type SettingsTab = "company" | "roles" | "notifications" | "appearance" | "integrations" | "data";

interface CompanyProfile {
  tradingName: string;
  legalEntity: string;
  registeredAddress: string;
  taxId: string;
  billingEmail: string;
  phone: string;
  currency: string;
  fiscalYearStart: string;
  timezone: string;
}

const DEFAULT_COMPANY: CompanyProfile = {
  tradingName: "MfgOps Precision Assembly",
  legalEntity: "MfgOps Industrial Solutions Corp LLC",
  registeredAddress: "4020 Technology Blvd, Suite 100, San Jose, CA 95110",
  taxId: "MFG-8841-US",
  billingEmail: "ops-billing@mfgops-platform.internal",
  phone: "+1 (408) 555-0199",
  currency: "USD",
  fiscalYearStart: "January",
  timezone: "America/Los_Angeles (PT)"
};

import { usePermissionsStore, type PermissionLevel, type RoleKey } from "../store/usePermissionsStore";

export interface RoleMember {
  id: string;
  name: string;
  employeeId: string;
  email: string;
  jobTitle: string;
  department: string;
  workCenter: string;
  shift: string;
  status: "present" | "remote" | "leave";
  initials: string;
  tenure: string;
}

export interface RoleDefinition {
  title: string;
  count: number;
  desc: string;
  color: string;
  accentBar: string;
  initials: string[];
  members: RoleMember[];
}

const ROLE_DEFINITIONS: RoleDefinition[] = [
  {
    title: "Superuser",
    count: 1,
    desc: "Break-glass platform owner with full unrestricted access.",
    color: "bg-slate-900",
    accentBar: "#0F172A",
    initials: ["SU"],
    members: [
      {
        id: "st-0",
        name: "Platform Superuser Owner",
        employeeId: "PMI-SEC-000",
        email: "superuser@mfg.com",
        jobTitle: "Break-Glass Platform Owner (Emergency Governance)",
        department: "Plant Operations",
        workCenter: "Global Governance & Failover Vault",
        shift: "On-Call Escalation",
        status: "present",
        initials: "SU",
        tenure: "6.0 yrs"
      }
    ]
  },
  {
    title: "Administrator",
    count: 1,
    desc: "IT Admin: Users, roles, settings & audit oversight.",
    color: "bg-red-500",
    accentBar: "#EF4444",
    initials: ["AD"],
    members: [
      {
        id: "st-1",
        name: "Lead Operations Admin",
        employeeId: "PMI-OPS-001",
        email: "admin@mfg.com",
        jobTitle: "Plant Operations Supervisor & System Administrator",
        department: "Plant Operations",
        workCenter: "Central Control & MES Dispatch",
        shift: "General Shift (08:00 – 17:00 WIB)",
        status: "present",
        initials: "AD",
        tenure: "5.0 yrs"
      }
    ]
  },
  {
    title: "Plant Manager",
    count: 2,
    desc: "Production KPIs, shift approvals, analytics.",
    color: "bg-amber-500",
    accentBar: "#F59E0B",
    initials: ["MG", "VP"],
    members: [
      {
        id: "st-19",
        name: "Marcus Gallagher",
        employeeId: "PMI-OPS-019",
        email: "marcus.g@mfg.internal",
        jobTitle: "Plant Operations Manager & MPS Lead",
        department: "Plant Operations",
        workCenter: "Central Control Office",
        shift: "General Shift (08:00 – 17:00 WIB)",
        status: "present",
        initials: "MG",
        tenure: "2.8 yrs"
      },
      {
        id: "st-6",
        name: "Victoria Park",
        employeeId: "PMI-OPS-006",
        email: "victoria.p@mfg.internal",
        jobTitle: "Deputy Plant Operations Superintendent",
        department: "Plant Operations",
        workCenter: "Plant 2 Operations Office",
        shift: "General Shift (08:00 – 17:00 WIB)",
        status: "present",
        initials: "VP",
        tenure: "6.6 yrs"
      }
    ]
  },
  {
    title: "Purchasing",
    count: 4,
    desc: "Purchase requests, vendor POs, RFQs.",
    color: "bg-blue-500",
    accentBar: "#3B82F6",
    initials: ["PS", "EL", "TN", "KW"],
    members: [
      {
        id: "st-17",
        name: "Priya Sharma",
        employeeId: "PMI-PRC-017",
        email: "priya.s@mfg.internal",
        jobTitle: "Procurement & Sourcing Lead",
        department: "Procurement & Sourcing",
        workCenter: "Administrative Procurement Office",
        shift: "General Shift (08:00 – 17:00 WIB)",
        status: "present",
        initials: "PS",
        tenure: "4.4 yrs"
      },
      {
        id: "st-18",
        name: "Eric Lin",
        employeeId: "PMI-PRC-018",
        email: "eric.lin@mfg.internal",
        jobTitle: "Vendor Relations & PO Specialist",
        department: "Procurement & Sourcing",
        workCenter: "Supplier Relations Hub",
        shift: "General Shift (08:00 – 17:00 WIB)",
        status: "remote",
        initials: "EL",
        tenure: "1.3 yrs"
      },
      {
        id: "st-23",
        name: "Taufik Nugroho",
        employeeId: "PMI-PRC-023",
        email: "taufik.n@mfg.internal",
        jobTitle: "Direct Raw Materials & Coil Buyer",
        department: "Procurement & Sourcing",
        workCenter: "Procurement Floor Desk",
        shift: "General Shift (08:00 – 17:00 WIB)",
        status: "present",
        initials: "TN",
        tenure: "3.2 yrs"
      },
      {
        id: "st-24",
        name: "Kenji Watanabe",
        employeeId: "PMI-PRC-024",
        email: "kenji.w@mfg.internal",
        jobTitle: "Strategic Commodity Sourcing Manager",
        department: "Procurement & Sourcing",
        workCenter: "Executive Sourcing Office",
        shift: "General Shift (08:00 – 17:00 WIB)",
        status: "present",
        initials: "KW",
        tenure: "5.1 yrs"
      }
    ]
  },
  {
    title: "Warehouse",
    count: 6,
    desc: "Goods receipts, pallet bins, stock reorder.",
    color: "bg-emerald-500",
    accentBar: "#10B981",
    initials: ["WI", "JC", "DK"],
    members: [
      {
        id: "st-14",
        name: "William Ibrahim",
        employeeId: "PMI-LOG-014",
        email: "william.i@mfg.internal",
        jobTitle: "Warehouse Logistics Supervisor",
        department: "Warehouse & Logistics",
        workCenter: "Warehouse Bay 1 · Raw Material Hub",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "WI",
        tenure: "3.7 yrs"
      },
      {
        id: "st-25",
        name: "James Chen",
        employeeId: "PMI-LOG-015",
        email: "james.chen@mfg.internal",
        jobTitle: "Inbound Dock Goods Receipt Clerk",
        department: "Warehouse & Logistics",
        workCenter: "Dock 3 Receiving Bay",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "JC",
        tenure: "2.0 yrs"
      },
      {
        id: "st-26",
        name: "Devi Kuncoro",
        employeeId: "PMI-LOG-016",
        email: "devi.k@mfg.internal",
        jobTitle: "FIFO Stock Controller & Bin Stager",
        department: "Warehouse & Logistics",
        workCenter: "Central Component Stockroom",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "DK",
        tenure: "4.2 yrs"
      },
      {
        id: "st-27",
        name: "Tomás Silva",
        employeeId: "PMI-LOG-025",
        email: "tomas.s@mfg.internal",
        jobTitle: "Outbound Pallet Shipping Coordinator",
        department: "Warehouse & Logistics",
        workCenter: "Logistics Hub Bay 1",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "TS",
        tenure: "3.5 yrs"
      },
      {
        id: "st-15",
        name: "Ravi Patel",
        employeeId: "PMI-LOG-026",
        email: "ravi.p@mfg.internal",
        jobTitle: "Customs & Trade Compliance Officer",
        department: "Warehouse & Logistics",
        workCenter: "Warehouse Bay 2 · Bonded Customs Zone",
        shift: "General Shift (08:00 – 17:00 WIB)",
        status: "present",
        initials: "RP",
        tenure: "1.5 yrs"
      },
      {
        id: "st-16",
        name: "Yusuf Kaya",
        employeeId: "PMI-LOG-027",
        email: "yusuf.k@mfg.internal",
        jobTitle: "Heavy Material Handler & Forklift Lead",
        department: "Warehouse & Logistics",
        workCenter: "Warehouse Bay 3 · Heavy Coil Staging",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "YK",
        tenure: "10 mo"
      }
    ]
  },
  {
    title: "Shop Floor",
    count: 12,
    desc: "Work orders, line executions, run logs.",
    color: "bg-purple-500",
    accentBar: "#8B5CF6",
    initials: ["OF", "TL", "RE", "+9"],
    members: [
      {
        id: "st-28",
        name: "Oliver Fischer",
        employeeId: "PMI-PROD-002",
        email: "oliver.f@mfg.internal",
        jobTitle: "Stamping Press Master Operator",
        department: "AC Manufacturing",
        workCenter: "Press Bay 4 · Sheet Forming",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "OF",
        tenure: "3.9 yrs"
      },
      {
        id: "st-29",
        name: "Tommy Lawson",
        employeeId: "PMI-PROD-003",
        email: "tommy.l@mfg.internal",
        jobTitle: "TIG Welding & Frame Assembly Tech",
        department: "AC Manufacturing",
        workCenter: "Frame Welding Station 2",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "TL",
        tenure: "2.6 yrs"
      },
      {
        id: "st-30",
        name: "Reza Pratama",
        employeeId: "PMI-PROD-004",
        email: "reza.p@mfg.internal",
        jobTitle: "Final Assembly Station Line Operator",
        department: "Refrigerator Line",
        workCenter: "Line A Final Staging",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "RE",
        tenure: "1.2 yrs"
      },
      {
        id: "st-2",
        name: "Felix Wagner",
        employeeId: "PMI-AC-005",
        email: "felix.w@mfg.internal",
        jobTitle: "CNC Tube Bending & Heat Exchanger Specialist",
        department: "AC Manufacturing",
        workCenter: "WC-AC-01 · AC Tube Bending Bay",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "FW",
        tenure: "4.1 yrs"
      },
      {
        id: "st-3",
        name: "Aiko Tanaka",
        employeeId: "PMI-AC-006",
        email: "aiko.t@mfg.internal",
        jobTitle: "Refrigerant Brazing Lead",
        department: "AC Manufacturing",
        workCenter: "WC-AC-01 · Copper Brazing Cell",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "AT",
        tenure: "3.1 yrs"
      },
      {
        id: "st-4",
        name: "Jonas Berg",
        employeeId: "PMI-AC-007",
        email: "jonas.b@mfg.internal",
        jobTitle: "Vacuum Evacuation & Refrigerant Charging Tech",
        department: "AC Manufacturing",
        workCenter: "WC-AC-02 · Vacuum Charging Bay",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "JB",
        tenure: "1.8 yrs"
      },
      {
        id: "st-5",
        name: "Lena Vogel",
        employeeId: "PMI-AC-008",
        email: "lena.v@mfg.internal",
        jobTitle: "Inverter Drive & PCB Specialist",
        department: "AC Manufacturing",
        workCenter: "WC-AC-02 · PCB Inverter Desk",
        shift: "Shift 2 (15:30 – 23:00 WIB)",
        status: "present",
        initials: "LV",
        tenure: "2.7 yrs"
      },
      {
        id: "st-7",
        name: "Kwame Mensah",
        employeeId: "PMI-RF-009",
        email: "kwame.m@mfg.internal",
        jobTitle: "Rigid PU Foam Injection Tech",
        department: "Refrigerator Line",
        workCenter: "WC-RF-01 · Cabinet PU Station",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "KM",
        tenure: "2.1 yrs"
      },
      {
        id: "st-8",
        name: "Bo Andersen",
        employeeId: "PMI-WM-010",
        email: "bo.a@mfg.internal",
        jobTitle: "Washer Drum Mechanics Specialist",
        department: "Washing Machine Line",
        workCenter: "WC-WM-01 · Drum Integration",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "BA",
        tenure: "2.4 yrs"
      },
      {
        id: "st-9",
        name: "Diego Alvarez",
        employeeId: "PMI-WM-011",
        email: "diego.a@mfg.internal",
        jobTitle: "Motor & Vibration Damper Tech",
        department: "Washing Machine Line",
        workCenter: "WC-WM-01 · Assembly Station",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "DA",
        tenure: "1.1 yrs"
      },
      {
        id: "st-10",
        name: "Amara Okafor",
        employeeId: "PMI-TV-012",
        email: "amara.o@mfg.internal",
        jobTitle: "SMT Mainboard Cleanroom Lead",
        department: "Display & TV Line",
        workCenter: "WC-TV-01 · SMT Bay 1",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "AO",
        tenure: "3.5 yrs"
      },
      {
        id: "st-11",
        name: "Hana Kim",
        employeeId: "PMI-TV-013",
        email: "hana.k@mfg.internal",
        jobTitle: "Display Panel & Optical Bonding Tech",
        department: "Display & TV Line",
        workCenter: "WC-TV-01 · Optical Cleanroom",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "HK",
        tenure: "2.0 yrs"
      }
    ]
  },
  {
    title: "Quality Control",
    count: 3,
    desc: "Defect inspection, tolerance, release.",
    color: "bg-teal-500",
    accentBar: "#14B8A6",
    initials: ["QC", "ER", "SV"],
    members: [
      {
        id: "st-12",
        name: "Quinn Caldwell",
        employeeId: "PMI-QAC-012",
        email: "quinn.c@mfg.internal",
        jobTitle: "Head of Quality Assurance & Metrology",
        department: "Quality Assurance",
        workCenter: "Central QC Testing Lab",
        shift: "General Shift (08:00 – 17:00 WIB)",
        status: "present",
        initials: "QC",
        tenure: "7.2 yrs"
      },
      {
        id: "st-31",
        name: "Elena Rostova",
        employeeId: "PMI-QAC-013",
        email: "elena.r@mfg.internal",
        jobTitle: "QC Dimensional & Tolerance Inspector",
        department: "Quality Assurance",
        workCenter: "Inspection Station 1",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "ER",
        tenure: "4.5 yrs"
      },
      {
        id: "st-13",
        name: "Satria Vardhan",
        employeeId: "PMI-QAC-030",
        email: "satria.v@mfg.internal",
        jobTitle: "High-Voltage Safety & Dielectric Inspector",
        department: "Quality Assurance",
        workCenter: "WC-QC-01 · Dielectric Hi-Pot Gate",
        shift: "Shift 1 (07:00 – 15:30 WIB)",
        status: "present",
        initials: "SV",
        tenure: "3.4 yrs"
      }
    ]
  }
];

export function Settings() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === "Admin" || user?.role === "Superuser";
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<SettingsTab>("company");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Role Members Dialog State
  const [selectedRoleModal, setSelectedRoleModal] = useState<RoleDefinition | null>(null);
  const [roleMemberSearch, setRoleMemberSearch] = useState("");

  // Assign Role Modal State
  const [assignRoleModalOpen, setAssignRoleModalOpen] = useState(false);
  const [assignedPerson, setAssignedPerson] = useState("Sam Whitfield · Automation & Maintenance Tech");
  const [assignedRole, setAssignedRole] = useState("Shop Floor");

  // Database-backed System Accounts State (Admin only)
  const [systemUsers, setSystemUsers] = useState<SystemUser[]>([]);
  const [systemRoles, setSystemRoles] = useState<SystemRole[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [usersRefresh, setUsersRefresh] = useState(0);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [newUserForm, setNewUserForm] = useState({ name: "", email: "", password: "", role_id: "" });
  const [userSubmitting, setUserSubmitting] = useState(false);
  const [userFormError, setUserFormError] = useState("");

  useEffect(() => {
    if (activeTab !== "roles" || !isAdmin) return;
    let cancelled = false;
    Promise.all([getSystemUsers(), getSystemRoles()])
      .then(([usersData, rolesData]) => {
        if (cancelled) return;
        setSystemUsers(Array.isArray(usersData) ? usersData : []);
        const rolesArr = Array.isArray(rolesData) ? rolesData : [];
        setSystemRoles(rolesArr);
        setUsersError("");
        setNewUserForm((prev) => ({
          ...prev,
          role_id: prev.role_id || rolesArr[0]?.id || "",
        }));
      })
      .catch((err: any) => {
        if (cancelled) return;
        setUsersError(err.userMessage || err.response?.data?.error || "Failed to load system user accounts.");
      })
      .finally(() => {
        if (!cancelled) setUsersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, isAdmin, usersRefresh]);

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormError("");
    setUserSubmitting(true);
    try {
      await createSystemUser(newUserForm);
      setCreateUserOpen(false);
      setNewUserForm({ name: "", email: "", password: "", role_id: systemRoles[0]?.id || "" });
      setUsersRefresh((v) => v + 1);
      showToast("New user account created in PostgreSQL.");
    } catch (err: any) {
      setUserFormError(err.response?.data?.error || "Failed to create user account.");
    } finally {
      setUserSubmitting(false);
    }
  };

  const handleToggleUserActive = async (target: SystemUser) => {
    try {
      await updateSystemUser(target.id, { is_active: !target.is_active });
      setUsersRefresh((v) => v + 1);
      showToast(`${target.email} is now ${!target.is_active ? "Active" : "Inactive"}.`);
    } catch (err: any) {
      showToast(err.response?.data?.error || "Failed to update user status.");
    }
  };

  const handleChangeUserRole = async (target: SystemUser, nextRoleId: string) => {
    if (!nextRoleId || nextRoleId === target.role_id) return;
    try {
      await updateSystemUser(target.id, { role_id: nextRoleId });
      setUsersRefresh((v) => v + 1);
      showToast(`Updated role for ${target.email}.`);
    } catch (err: any) {
      showToast(err.response?.data?.error || "Failed to update user role.");
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // ── Tab 1: Company Profile State ──────────────────────────────────────────
  const [profile, setProfile] = useState<CompanyProfile>(() => {
    const saved = localStorage.getItem("mfg-company-profile");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return DEFAULT_COMPANY;
      }
    }
    return DEFAULT_COMPANY;
  });

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      showToast("Access Denied: Only Administrators are authorized to update the company legal profile.");
      return;
    }
    localStorage.setItem("mfg-company-profile", JSON.stringify(profile));
    showToast("Company profile saved and updated on official document templates.");
  };

  const handleProfileRevert = () => {
    if (!isAdmin) {
      showToast("Access Denied: Only Administrators are authorized to restore the company profile.");
      return;
    }
    setProfile(DEFAULT_COMPANY);
    localStorage.setItem("mfg-company-profile", JSON.stringify(DEFAULT_COMPANY));
    showToast("Company profile reverted to system default.");
  };

  // ── Tab 2: Users & Roles Permissions Matrix ──────────────────────────────
  const { matrix: permissions, cycleCell, resetPermissions } = usePermissionsStore();

  const cyclePermission = (rowIndex: number, roleKey: RoleKey) => {
    if (!isAdmin) {
      showToast("Access Denied: Only Administrators are authorized to modify the system permissions matrix.");
      return;
    }
    const row = permissions[rowIndex];
    if (!row) return;
    cycleCell(row.module, roleKey);
    showToast(`${row.module} permissions for ${roleKey} updated.`);
  };

  // ── Tab 3: Notifications State ────────────────────────────────────────────
  const [notifSettings, setNotifSettings] = useState({
    production: true,
    stock: true,
    procurement: true,
    quality: true,
    shipping: true,
    people: false,
    morningDigest: true,
    channel: "bell" as "bell" | "bell-email" | "bell-phone"
  });

  // ── Tab 4: Appearance State ───────────────────────────────────────────────
  const [themeMode, setThemeMode] = useState<"light" | "dark" | "system">(() => {
    const saved = localStorage.getItem("mfg-theme-mode");
    if (saved === "dark" || saved === "light" || saved === "system") return saved;
    return "light";
  });

  const [accentColor, setAccentColor] = useState<AccentId>(() => {
    return normalizeAccentColor(localStorage.getItem("mfg-accent-color"));
  });

  const [density, setDensity] = useState<"comfortable" | "compact">(() => {
    return (localStorage.getItem("mfg-ui-density") as any) || "comfortable";
  });

  const [weekStart, setWeekStart] = useState<"monday" | "sunday">(() => {
    return (localStorage.getItem("mfg-week-start") as any) || "monday";
  });

  useEffect(() => {
    if (themeMode === "dark") {
      document.documentElement.classList.add("dark");
    } else if (themeMode === "light") {
      document.documentElement.classList.remove("dark");
    } else {
      // System mode
      const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      if (isDark) {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }
    localStorage.setItem("mfg-theme-mode", themeMode);
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.setAttribute("data-accent", accentColor);
  }, [accentColor]);

  const handleAccentChange = (color: AccentId) => {
    const normalized = normalizeAccentColor(color);
    setAccentColor(normalized);
    localStorage.setItem("mfg-accent-color", normalized);
    document.documentElement.setAttribute("data-accent", normalized);
    window.dispatchEvent(new CustomEvent("mfg-accent-change", { detail: normalized }));
    showToast(`Accent color set to ${normalized.toUpperCase()} · Brand highlights updated.`);
  };

  const handleDensityChange = (d: "comfortable" | "compact") => {
    setDensity(d);
    localStorage.setItem("mfg-ui-density", d);
    showToast(`Table density set to ${d}`);
  };

  // ── Tab 5: Integrations State ─────────────────────────────────────────────
  const [integrationsFilter, setIntegrationsFilter] = useState<"all" | "connected" | "available">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [integrations, setIntegrations] = useState<SystemIntegration[]>([]);
  const [integrationsLoaded, setIntegrationsLoaded] = useState(false);
  const [integrationsError, setIntegrationsError] = useState("");
  const [integrationsRefresh, setIntegrationsRefresh] = useState(0);
  const [editingIntegration, setEditingIntegration] = useState<SystemIntegration | null>(null);
  const [integrationForm, setIntegrationForm] = useState({
    endpoint_url: "",
    secret_env_var: "",
    config_json: "{}",
  });
  const [integrationSubmitting, setIntegrationSubmitting] = useState(false);
  const [integrationFormError, setIntegrationFormError] = useState("");
  const [testingIntegrationId, setTestingIntegrationId] = useState<string | null>(null);
  const [integrationEvents, setIntegrationEvents] = useState<IntegrationEvent[]>([]);
  const [integrationEventsLoading, setIntegrationEventsLoading] = useState(false);

  useEffect(() => {
    if (activeTab !== "integrations") return;
    let cancelled = false;
    getSystemIntegrations()
      .then((rows) => {
        if (cancelled) return;
        setIntegrations(Array.isArray(rows) ? rows : []);
        setIntegrationsError("");
      })
      .catch((err: any) => {
        if (cancelled) return;
        setIntegrationsError(err.userMessage || err.response?.data?.error || "Failed to load integrations.");
      })
      .finally(() => {
        if (!cancelled) setIntegrationsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, integrationsRefresh]);

  const integrationsLoading = !integrationsLoaded && !integrationsError;

  const loadEventsForModal = async (id: string) => {
    setIntegrationEventsLoading(true);
    try {
      const rows = await getIntegrationEvents(id, 10);
      setIntegrationEvents(Array.isArray(rows) ? rows : []);
    } catch {
      setIntegrationEvents([]);
    } finally {
      setIntegrationEventsLoading(false);
    }
  };

  const openIntegrationModal = (item: SystemIntegration) => {
    setEditingIntegration(item);
    setIntegrationForm({
      endpoint_url: item.endpoint_url || "",
      secret_env_var: item.secret_env_var || "",
      config_json: JSON.stringify(item.config || {}, null, 2),
    });
    setIntegrationFormError("");
    setIntegrationEvents([]);
    void loadEventsForModal(item.id);
  };

  const handleTestIntegration = async (item: SystemIntegration) => {
    if (!isAdmin) return;
    if (item.requires_endpoint && !item.endpoint_url) {
      openIntegrationModal(item);
      setIntegrationFormError("Save an endpoint URL first before running a connection test.");
      return;
    }
    setTestingIntegrationId(item.id);
    try {
      const result = await testSystemIntegration(item.id);
      if (result.integration) {
        setIntegrations((prev) => prev.map((row) => (row.id === result.integration.id ? result.integration : row)));
        if (editingIntegration?.id === result.integration.id) {
          setEditingIntegration(result.integration);
        }
      }
      if (editingIntegration?.id === item.id) {
        void loadEventsForModal(item.id);
      }
      showToast(`${item.name}: ${result.message}`);
    } catch (err: any) {
      showToast(err.response?.data?.error || err.message || "Connection test failed.");
    } finally {
      setTestingIntegrationId(null);
    }
  };

  const toggleIntegration = async (item: SystemIntegration) => {
    if (!isAdmin) {
      showToast("Only Administrators or Superusers can modify integrations.");
      return;
    }
    const nextStatus = item.status === "available" ? "connected" : "available";
    if (nextStatus === "connected" && item.requires_endpoint && !item.endpoint_url) {
      openIntegrationModal(item);
      setIntegrationFormError("Enter a valid endpoint URL before enabling this connector.");
      return;
    }
    try {
      const updated = await updateSystemIntegration(item.id, { status: nextStatus });
      setIntegrations((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
      showToast(`${item.name} is now ${nextStatus === "connected" ? "connected" : "disconnected"}.`);
    } catch (err: any) {
      showToast(err.response?.data?.error || err.message || "Failed to update integration.");
    }
  };

  const handleSaveIntegrationConfig = async (connectAfterSave: boolean) => {
    if (!editingIntegration || !isAdmin) return;
    setIntegrationFormError("");

    let parsedConfig: Record<string, any> = {};
    try {
      const raw = integrationForm.config_json.trim() || "{}";
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        setIntegrationFormError("Advanced config must be a JSON object.");
        return;
      }
      parsedConfig = parsed;
    } catch {
      setIntegrationFormError("Invalid JSON syntax in configuration parameters.");
      return;
    }

    setIntegrationSubmitting(true);
    try {
      const updated = await updateSystemIntegration(editingIntegration.id, {
        endpoint_url: integrationForm.endpoint_url.trim() || null,
        secret_env_var: integrationForm.secret_env_var.trim() || null,
        config: parsedConfig,
        ...(connectAfterSave ? { status: "connected" as const } : {}),
      });
      setIntegrations((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
      setEditingIntegration(null);
      showToast(
        connectAfterSave
          ? `${updated.name} configured and enabled.`
          : `Saved configuration for ${updated.name}.`
      );
    } catch (err: any) {
      setIntegrationFormError(
        err.response?.data?.error || err.message || "Failed to save integration configuration."
      );
    } finally {
      setIntegrationSubmitting(false);
    }
  };

  const filteredIntegrations = integrations.filter((item) => {
    const matchesFilter =
      integrationsFilter === "all" ||
      (integrationsFilter === "connected" && (item.status === "connected" || item.status === "attention")) ||
      (integrationsFilter === "available" && item.status === "available");
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-8 z-50 bg-[#18181B] text-white text-xs px-4 py-2.5 rounded-full shadow-2xl border border-stone-700/80 flex items-center gap-2.5 animate-in slide-in-from-top-2 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Non-Admin Role Alert Banner */}
      {!isAdmin && (
        <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <span className="font-bold">Restricted Permissions Mode ({user?.role || "Staff"}):</span> You are signed in with a non-administrator account. Company configuration, role assignments, and platform resets are <strong>Read-Only</strong> for this role.
            </div>
          </div>
          <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-amber-200/70 dark:bg-amber-900/60 text-amber-950 dark:text-amber-200 text-[10px] font-mono font-bold uppercase tracking-wider self-start sm:self-center">
            Certified Read-Only
          </span>
        </div>
      )}

      {/* Main Settings Title Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100">
            Platform Settings
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Manage company profile, RBAC matrix, alert routing, interface themes, and equipment integrations.
          </p>
        </div>
        <div className="text-[11px] text-stone-400 dark:text-stone-500 font-mono flex items-center gap-2 self-start sm:self-center">
          <span className="px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-sans font-semibold">
            {user?.name || "Operator"} · {user?.role || "Staff"}
          </span>
          <span className="hidden sm:inline">|</span>
          <span className="flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-stone-400" />
            Config saved locally
          </span>
        </div>
      </div>

      {/* 2-Column Responsive Layout: Left Sidebar Nav + Right Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* ── Left Navigation Sub-Sidebar ───────────────────────────────────── */}
        <aside className="lg:col-span-3 bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-2.5 shadow-xs space-y-1">
          {[
            { id: "company" as const, title: "Company", sub: "Name, address, tax ID", icon: Building2 },
            { id: "roles" as const, title: "Users & roles", sub: "Who can see and change what", icon: ShieldCheck },
            { id: "notifications" as const, title: "Notifications", sub: "What reaches your bell", icon: Bell },
            { id: "appearance" as const, title: "Appearance", sub: "Theme, accent, density", icon: Palette },
            { id: "integrations" as const, title: "Integrations", sub: "SCADA, ERP, terminals", icon: Layers },
            { id: "data" as const, title: "Data", sub: "Export or start over", icon: Download },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-start gap-3 p-3 rounded-xl text-left transition-all cursor-pointer border ${
                  isActive
                    ? "brand-soft shadow-2xs font-bold"
                    : "border-transparent text-slate-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-900/60"
                }`}
              >
                <div className={`p-2 rounded-lg shrink-0 transition-colors ${isActive ? "brand-bg" : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400"}`}>
                  <TabIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold leading-tight">{tab.title}</div>
                  <div className="text-[11px] text-stone-400 dark:text-stone-500 mt-0.5 font-normal truncate">
                    {tab.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* ── Right Content Panel ───────────────────────────────────────────── */}
        <div className="lg:col-span-9 space-y-6">

          {/* ═══════════════════════════════════════════════════════════════════
              TAB 1: COMPANY / FACILITY PROFILE
             ═══════════════════════════════════════════════════════════════════ */}
          {activeTab === "company" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left: Form */}
              <div className="xl:col-span-7 bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-6 shadow-xs">
                <div className="mb-6">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 brand-icon" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                      Company profile
                    </h2>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                    Heads every purchase order, goods receipt note and dispatch traveler.
                  </p>
                </div>

                <form onSubmit={handleProfileSave} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                      Trading name
                    </label>
                    <input
                      type="text"
                      value={profile.tradingName}
                      onChange={(e) => setProfile({ ...profile, tradingName: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white focus:outline-none brand-focus"
                      placeholder="e.g. MfgOps Precision Assembly"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                      Legal entity
                    </label>
                    <input
                      type="text"
                      value={profile.legalEntity}
                      onChange={(e) => setProfile({ ...profile, legalEntity: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white focus:outline-none brand-focus"
                      placeholder="e.g. MfgOps Industrial Solutions Corp LLC"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                      Registered address
                    </label>
                    <input
                      type="text"
                      value={profile.registeredAddress}
                      onChange={(e) => setProfile({ ...profile, registeredAddress: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white focus:outline-none brand-focus"
                      placeholder="Street, City, State / Province, Postal Code"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        EIN / Tax ID
                      </label>
                      <input
                        type="text"
                        value={profile.taxId}
                        onChange={(e) => setProfile({ ...profile, taxId: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white font-mono focus:outline-none brand-focus"
                        placeholder="e.g. 93-4418207"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Billing email
                      </label>
                      <input
                        type="email"
                        value={profile.billingEmail}
                        onChange={(e) => setProfile({ ...profile, billingEmail: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white font-mono focus:outline-none brand-focus"
                        placeholder="billing@domain.com"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Phone
                      </label>
                      <input
                        type="text"
                        value={profile.phone}
                        onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white font-mono focus:outline-none brand-focus"
                        placeholder="+1 (555) 000-0000"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Currency
                      </label>
                      <select
                        value={profile.currency}
                        onChange={(e) => setProfile({ ...profile, currency: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white focus:outline-none brand-focus"
                      >
                        <option value="USD">USD ($)</option>
                        <option value="IDR">IDR (Rp)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="JPY">JPY (¥)</option>
                        <option value="GBP">GBP (£)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Fiscal year starts
                      </label>
                      <select
                        value={profile.fiscalYearStart}
                        onChange={(e) => setProfile({ ...profile, fiscalYearStart: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white focus:outline-none brand-focus"
                      >
                        <option value="January">January</option>
                        <option value="April">April</option>
                        <option value="July">July</option>
                        <option value="October">October</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Time zone
                      </label>
                      <select
                        value={profile.timezone}
                        onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white focus:outline-none brand-focus"
                      >
                        <option value="America/Los_Angeles (PT)">America/Los_Angeles (PT)</option>
                        <option value="Asia/Jakarta (WIB)">Asia/Jakarta (WIB)</option>
                        <option value="America/New_York (ET)">America/New_York (ET)</option>
                        <option value="Europe/London (GMT)">Europe/London (GMT)</option>
                        <option value="Asia/Tokyo (JST)">Asia/Tokyo (JST)</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-stone-100 dark:border-stone-800 flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={handleProfileRevert}
                      className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                        isAdmin
                          ? "text-stone-500 hover:text-slate-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                          : "text-stone-300 dark:text-stone-600 cursor-not-allowed"
                      }`}
                    >
                      Revert
                    </button>
                    <button
                      type="submit"
                      disabled={!isAdmin}
                      className={`px-4 py-2 rounded-full font-semibold text-xs flex items-center gap-1.5 shadow-xs transition-colors ${
                        isAdmin
                          ? "brand-btn cursor-pointer"
                          : "bg-stone-200 dark:bg-stone-800 text-stone-400 dark:text-stone-500 cursor-not-allowed opacity-80"
                      }`}
                      title={isAdmin ? "Save profile" : "Administrators only"}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Save profile
                    </button>
                  </div>
                </form>
              </div>

              {/* Right: Live Document Preview */}
              <div className="xl:col-span-5 bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800 mb-4">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-stone-400" />
                    <span className="text-xs font-bold text-slate-900 dark:text-stone-100">
                      On your documents
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full brand-soft border text-[10px] font-bold tracking-wider uppercase">
                    Live preview
                  </span>
                </div>

                {/* Simulated Document Box */}
                <div className="p-4 bg-stone-50/70 dark:bg-stone-900/60 border border-stone-200/80 dark:border-stone-800 rounded-xl space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg brand-bg flex items-center justify-center font-bold text-xs shrink-0 transition-colors">
                        {profile.tradingName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {profile.tradingName || "Trading Name"}
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-stone-400">
                          {profile.legalEntity || "Legal Entity"}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase tracking-wider font-bold text-stone-400">
                        Purchase Order
                      </div>
                      <div className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                        PO-2026-0814
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-[10px] pt-3 border-t border-stone-200/60 dark:border-stone-800">
                    <div>
                      <span className="text-stone-400 uppercase tracking-wider block font-semibold mb-0.5">Facility From:</span>
                      <p className="text-slate-700 dark:text-stone-300 leading-tight">
                        {profile.registeredAddress || "Address here"}
                      </p>
                    </div>
                    <div>
                      <span className="text-stone-400 uppercase tracking-wider block font-semibold mb-0.5">Plant Tax ID:</span>
                      <p className="text-slate-700 dark:text-stone-300 font-mono">
                        {profile.taxId || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-[10px]">
                    <div>
                      <span className="text-stone-400 uppercase tracking-wider block font-semibold mb-0.5">Contact:</span>
                      <p className="text-slate-700 dark:text-stone-300 truncate font-mono">
                        {profile.billingEmail}
                      </p>
                      <p className="text-slate-700 dark:text-stone-300 font-mono">
                        {profile.phone}
                      </p>
                    </div>
                    <div>
                      <span className="text-stone-400 uppercase tracking-wider block font-semibold mb-0.5">Amounts in:</span>
                      <p className="font-bold text-slate-900 dark:text-white font-mono">
                        {profile.currency}
                      </p>
                    </div>
                  </div>

                  {/* Skeleton lines for document body */}
                  <div className="pt-3 border-t border-dashed border-stone-200 dark:border-stone-700 space-y-1.5 opacity-60">
                    <div className="h-2 bg-stone-200 dark:bg-stone-700 rounded-full w-full" />
                    <div className="h-2 bg-stone-200 dark:bg-stone-700 rounded-full w-5/6" />
                    <div className="h-2 bg-stone-200 dark:bg-stone-700 rounded-full w-2/3" />
                  </div>
                </div>

                <div className="mt-3 text-[10px] text-stone-400 dark:text-stone-500 font-mono text-center">
                  Fiscal year from {profile.fiscalYearStart} · times in {profile.timezone}
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              TAB 2: USERS & ROLES (PERMISSIONS MATRIX)
             ═══════════════════════════════════════════════════════════════════ */}
          {activeTab === "roles" && (
            <div className="space-y-6">
              {/* Top Roles Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                {ROLE_DEFINITIONS.map((r) => {
                  const isSelected = selectedRoleModal?.title === r.title;
                  return (
                    <div
                      key={r.title}
                      onClick={() => {
                        setSelectedRoleModal(r);
                        setRoleMemberSearch("");
                      }}
                      className={`bg-white dark:bg-[#18181B] border rounded-xl p-3 shadow-2xs flex flex-col justify-between cursor-pointer transition-all duration-150 group select-none ${
                        isSelected
                          ? "brand-border brand-ring brand-soft shadow-xs"
                          : "border-stone-200/90 dark:border-stone-800 hover:shadow-md hover:-translate-y-0.5"
                      }`}
                      title={`Click to view all ${r.count} ${r.title} members`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                            {r.title}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 rounded-full group-hover:bg-amber-100 dark:group-hover:bg-amber-950 group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                            {r.count}
                          </span>
                        </div>
                        <p className="text-[10px] text-stone-500 dark:text-stone-400 leading-tight line-clamp-2">
                          {r.desc}
                        </p>
                      </div>

                      <div className="mt-3 pt-2 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between">
                        <div className="flex -space-x-1.5 overflow-hidden">
                          {r.initials.map((init, idx) => (
                            <div
                              key={idx}
                              className="w-5 h-5 rounded-full bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 text-[9px] font-bold flex items-center justify-center border border-white dark:border-stone-900 shadow-2xs"
                            >
                              {init}
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-semibold text-amber-600 dark:text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity flex items-center">
                            View <ChevronRight className="w-2.5 h-2.5 ml-0.5" />
                          </span>
                          <div className={`h-1 w-6 rounded-full ${r.color}`} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Permissions Table Matrix */}
              <div className="bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-stone-100 dark:border-stone-800 mb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                        Permissions Matrix
                      </h2>
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      Click a cell to cycle <span className="font-semibold text-stone-400 dark:text-stone-500">None</span> → <span className="font-semibold text-blue-600 dark:text-blue-400">View</span> → <span className="font-semibold text-amber-600 dark:text-amber-400">Edit</span>. Superusers keep break-glass full edit access; IT Administrators govern users &amp; system settings without transactional overrides.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isAdmin) {
                        showToast("Access Denied: Only Administrators are authorized to assign roles.");
                        return;
                      }
                      setAssignRoleModalOpen(true);
                    }}
                    className={`px-3.5 py-1.5 rounded-full font-semibold text-xs flex items-center gap-1.5 self-start sm:self-center transition-colors shadow-xs ${
                      isAdmin
                        ? "bg-slate-900 dark:bg-amber-600 text-white hover:bg-slate-800 dark:hover:bg-amber-500 cursor-pointer"
                        : "bg-stone-200 dark:bg-stone-800 text-stone-400 dark:text-stone-500 cursor-not-allowed opacity-80"
                    }`}
                    title={isAdmin ? "Assign a role" : "Administrators only"}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Assign a role
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left whitespace-nowrap">
                    <thead>
                      <tr className="border-b border-stone-200 dark:border-stone-800 text-[11px] uppercase tracking-wider text-stone-400 dark:text-stone-500">
                        <th className="py-2.5 px-3 font-semibold">Module</th>
                        <th className="py-2.5 px-3 font-semibold text-center">Superuser</th>
                        <th className="py-2.5 px-3 font-semibold text-center">IT Admin</th>
                        <th className="py-2.5 px-3 font-semibold text-center">Manager</th>
                        <th className="py-2.5 px-3 font-semibold text-center">Purchasing</th>
                        <th className="py-2.5 px-3 font-semibold text-center">Warehouse</th>
                        <th className="py-2.5 px-3 font-semibold text-center">Shop Floor</th>
                        <th className="py-2.5 px-3 font-semibold text-center">Quality</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800/60 font-medium">
                      {permissions.map((row, idx) => {
                        const renderBadge = (level: PermissionLevel, isLocked = false, onClick?: () => void) => {
                          const effectivelyLocked = isLocked || !isAdmin;
                          if (level === "edit") {
                            return (
                              <button
                                type="button"
                                disabled={effectivelyLocked}
                                onClick={onClick}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 transition-all ${effectivelyLocked ? "opacity-75 cursor-default" : "hover:scale-105 cursor-pointer"}`}
                              >
                                <Edit3 className="w-2.5 h-2.5" />
                                Edit
                              </button>
                            );
                          }
                          if (level === "view") {
                            return (
                              <button
                                type="button"
                                disabled={effectivelyLocked}
                                onClick={onClick}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 transition-all ${effectivelyLocked ? "opacity-75 cursor-default" : "hover:scale-105 cursor-pointer"}`}
                              >
                                <Eye className="w-2.5 h-2.5" />
                                View
                              </button>
                            );
                          }
                          return (
                            <button
                              type="button"
                              disabled={effectivelyLocked}
                              onClick={onClick}
                              className={`inline-flex items-center justify-center text-[11px] text-stone-400 dark:text-stone-500 font-mono px-2 py-0.5 rounded ${effectivelyLocked ? "cursor-default" : "hover:text-slate-900 dark:hover:text-white cursor-pointer"}`}
                            >
                              — No access
                            </button>
                          );
                        };

                        return (
                          <tr key={row.module} className="hover:bg-stone-50/60 dark:hover:bg-stone-900/40">
                            <td className="py-3 px-3 font-semibold text-slate-900 dark:text-stone-100">
                              {row.module}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {renderBadge("edit", true)}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {renderBadge(row.admin, row.module === "System Settings", () => cyclePermission(idx, "admin"))}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {renderBadge(row.manager, false, () => cyclePermission(idx, "manager"))}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {renderBadge(row.purchasing, false, () => cyclePermission(idx, "purchasing"))}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {renderBadge(row.warehouse, false, () => cyclePermission(idx, "warehouse"))}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {renderBadge(row.production, false, () => cyclePermission(idx, "production"))}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {renderBadge(row.quality, false, () => cyclePermission(idx, "quality"))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Database-Backed System Accounts (Admin CRUD) */}
              {isAdmin && (
                <div className="bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-stone-100 dark:border-stone-800">
                    <div>
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 brand-icon" />
                        <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                          System Login Accounts
                        </h2>
                      </div>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Manage live PostgreSQL operator accounts, assign roles, or deactivate access immediately.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUserFormError("");
                        setCreateUserOpen(true);
                      }}
                      className="px-3.5 py-1.5 rounded-full font-semibold text-xs flex items-center gap-1.5 self-start sm:self-center bg-slate-900 dark:bg-amber-600 text-white hover:bg-slate-800 dark:hover:bg-amber-500 transition-colors shadow-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Account
                    </button>
                  </div>

                  {usersError && (
                    <div className="p-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                      {usersError}
                    </div>
                  )}

                  {usersLoading ? (
                    <div className="py-8 text-center text-xs text-stone-400 italic">Loading system accounts...</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left whitespace-nowrap">
                        <thead>
                          <tr className="border-b border-stone-200 dark:border-stone-800 text-[11px] uppercase tracking-wider text-stone-400 dark:text-stone-500">
                            <th className="py-2.5 px-3 font-semibold">Name</th>
                            <th className="py-2.5 px-3 font-semibold">Work Email</th>
                            <th className="py-2.5 px-3 font-semibold">Assigned Role</th>
                            <th className="py-2.5 px-3 font-semibold">Status</th>
                            <th className="py-2.5 px-3 font-semibold text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                          {systemUsers.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-6 text-center text-stone-400 italic">
                                No user accounts found.
                              </td>
                            </tr>
                          ) : (
                            systemUsers.map((u) => {
                              const isSelf = u.id === user?.id;
                              return (
                                <tr key={u.id} className="hover:bg-stone-50/60 dark:hover:bg-stone-900/40">
                                  <td className="py-3 px-3 font-semibold text-slate-800 dark:text-stone-200">
                                    {u.name} {isSelf && <span className="ml-1 text-[10px] font-mono text-amber-600">(You)</span>}
                                  </td>
                                  <td className="py-3 px-3 font-mono text-stone-600 dark:text-stone-400">{u.email}</td>
                                  <td className="py-3 px-3">
                                    <select
                                      aria-label={`Role for ${u.email}`}
                                      disabled={isSelf}
                                      value={u.role_id}
                                      onChange={(e) => handleChangeUserRole(u, e.target.value)}
                                      className="px-2.5 py-1 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-slate-800 dark:text-stone-200 disabled:opacity-60"
                                    >
                                      {systemRoles.map((r) => (
                                        <option key={r.id} value={r.id}>
                                          {r.name}
                                        </option>
                                      ))}
                                    </select>
                                  </td>
                                  <td className="py-3 px-3">
                                    <span
                                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        u.is_active
                                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                                          : "bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                                      }`}
                                    >
                                      {u.is_active ? "Active" : "Inactive"}
                                    </span>
                                  </td>
                                  <td className="py-3 px-3 text-center">
                                    <button
                                      type="button"
                                      disabled={isSelf}
                                      onClick={() => handleToggleUserActive(u)}
                                      className="px-3 py-1 rounded-full border border-stone-200 dark:border-stone-700 text-[11px] font-semibold text-slate-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                    >
                                      {u.is_active ? "Deactivate" : "Reactivate"}
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              TAB 3: NOTIFICATIONS ROUTING
             ═══════════════════════════════════════════════════════════════════ */}
          {activeTab === "notifications" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left: Toggles */}
              <div className="xl:col-span-7 bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-5">
                <div>
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 brand-icon" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                      What reaches you
                    </h2>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                    Turn off a category and it stops ringing the operational bell. It still remains logged in the Audit Activity trail.
                  </p>
                </div>

                <div className="space-y-3.5 divide-y divide-stone-100 dark:divide-stone-800">
                  {[
                    {
                      key: "production" as const,
                      title: "Production & Work Orders",
                      desc: "A work order falls behind schedule, a rush batch starts, or a machine run completes.",
                      icon: Sliders,
                      iconClass: "brand-icon",
                    },
                    {
                      key: "stock" as const,
                      title: "Inventory & Raw Materials",
                      desc: "Anything drops below reorder point or safety stock; a goods receipt (GRN) is received.",
                      icon: Database,
                      iconClass: "text-blue-600",
                    },
                    {
                      key: "procurement" as const,
                      title: "Procurement & Supplier POs",
                      desc: "A purchase requisition requires manager authorization; supplier delays notice.",
                      icon: FileText,
                      iconClass: "text-emerald-600",
                    },
                    {
                      key: "quality" as const,
                      title: "Quality Control & Inspections",
                      desc: "A batch fails dimension check, defect threshold is breached, or quarantine is locked.",
                      icon: ShieldCheck,
                      iconClass: "text-teal-600",
                    },
                    {
                      key: "shipping" as const,
                      title: "Freight & Loading Dock",
                      desc: "An inbound freight container is delayed or a pallet shipment departs the facility.",
                      icon: Radio,
                      iconClass: "text-indigo-600",
                    },
                    {
                      key: "people" as const,
                      title: "Shift Handovers & Attendance",
                      desc: "Operator shift handover logs, station reassignment, and overtime approvals.",
                      icon: Clock,
                      iconClass: "text-purple-600",
                    },
                  ].map((item) => {
                    const ItemIcon = item.icon;
                    const enabled = notifSettings[item.key];
                    return (
                      <div key={item.key} className="pt-3.5 flex items-center justify-between gap-4">
                        <div>
                          <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <ItemIcon className={`w-3.5 h-3.5 ${item.iconClass}`} /> {item.title}
                          </span>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                            {item.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={item.title}
                          onClick={() => setNotifSettings({ ...notifSettings, [item.key]: !enabled })}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            enabled ? "brand-bg" : "bg-stone-200 dark:bg-stone-700"
                          }`}
                        >
                          <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full brand-toggle-thumb shadow-sm ring-0 transition duration-200 ease-in-out ${
                            enabled ? "translate-x-4 brand-toggle-thumb-active" : "translate-x-0"
                          }`} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Morning Digest Banner */}
                <div className="p-3.5 bg-stone-50 dark:bg-stone-900/60 rounded-xl border border-stone-200/80 dark:border-stone-800 flex items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 brand-icon" /> Morning Shift Digest
                    </span>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                      Yesterday&apos;s OEE numbers and today&apos;s master schedule, delivered at 07:00 AM.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={notifSettings.morningDigest}
                    aria-label="Morning Shift Digest"
                    onClick={() => setNotifSettings({ ...notifSettings, morningDigest: !notifSettings.morningDigest })}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      notifSettings.morningDigest ? "brand-bg" : "bg-stone-200 dark:bg-stone-700"
                    }`}
                  >
                    <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full brand-toggle-thumb shadow-sm ring-0 transition duration-200 ease-in-out ${
                      notifSettings.morningDigest ? "translate-x-4 brand-toggle-thumb-active" : "translate-x-0"
                    }`} />
                  </button>
                </div>

                {/* Dispatch Channel Selector */}
                <div className="pt-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1.5">
                    Send them to
                  </label>
                  <div className="inline-flex rounded-full p-1 bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-xs">
                    {[
                      { id: "bell" as const, label: "Bell only" },
                      { id: "bell-email" as const, label: "Bell + Email" },
                      { id: "bell-phone" as const, label: "Bell + Phone SMS" },
                    ].map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setNotifSettings({ ...notifSettings, channel: ch.id })}
                        className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                          notifSettings.channel === ch.id
                            ? "brand-bg shadow-xs"
                            : "text-stone-500 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Simulated "Today with these settings" */}
              <div className="xl:col-span-5 bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-stone-400" />
                    <span className="text-xs font-bold text-slate-900 dark:text-stone-100">
                      Today, with these settings
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 font-mono text-[10px] font-bold">
                    4 of 5 active
                  </span>
                </div>

                <div className="space-y-3">
                  {notifSettings.production && (
                    <div className="p-3 bg-stone-50 dark:bg-stone-900/60 rounded-xl border border-stone-200/60 dark:border-stone-800 flex items-start gap-2.5">
                      <div className="w-6 h-6 rounded-md bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Sliders className="w-3 h-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 dark:text-stone-200 leading-tight">
                          WO-2042 TIG welding is 2 hrs behind
                        </p>
                        <p className="text-[10px] text-stone-400 dark:text-stone-500 mt-0.5">
                          Harbor & Hill batch is flagged as rush order · 1h ago
                        </p>
                      </div>
                      <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                    </div>
                  )}

                  {notifSettings.stock && (
                    <div className="p-3 bg-stone-50 dark:bg-stone-900/60 rounded-xl border border-stone-200/60 dark:border-stone-800 flex items-start gap-2.5">
                      <div className="w-6 h-6 rounded-md bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Database className="w-3 h-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 dark:text-stone-200 leading-tight">
                          Bearing 6204-2RS below reorder level
                        </p>
                        <p className="text-[10px] text-stone-400 dark:text-stone-500 mt-0.5">
                          12 remaining in Bin B-04 (50 required) · 2h ago
                        </p>
                      </div>
                      <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                    </div>
                  )}

                  {notifSettings.shipping && (
                    <div className="p-3 bg-stone-50 dark:bg-stone-900/60 rounded-xl border border-stone-200/60 dark:border-stone-800 flex items-start gap-2.5">
                      <div className="w-6 h-6 rounded-md bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Radio className="w-3 h-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 dark:text-stone-200 leading-tight">
                          Pallet SHP-7711 held at customs
                        </p>
                        <p className="text-[10px] text-stone-400 dark:text-stone-500 mt-0.5">
                          Commercial invoice requires HS classification code · 3h ago
                        </p>
                      </div>
                      <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                    </div>
                  )}

                  {notifSettings.procurement && (
                    <div className="p-3 bg-stone-50 dark:bg-stone-900/60 rounded-xl border border-stone-200/60 dark:border-stone-800 flex items-start gap-2.5">
                      <div className="w-6 h-6 rounded-md bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                        <FileText className="w-3 h-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 dark:text-stone-200 leading-tight">
                          PO-2026-0043 approved by Plant Manager
                        </p>
                        <p className="text-[10px] text-stone-400 dark:text-stone-500 mt-0.5">
                          Issued to Pacific Steel Wire LLC for 5,000 kg wire · 5h ago
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2 text-[11px] text-stone-400 dark:text-stone-500 text-center font-mono">
                  1 muted notice still logged in Audit Trail.
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              TAB 4: APPEARANCE (THEME, ACCENT, DENSITY)
             ═══════════════════════════════════════════════════════════════════ */}
          {activeTab === "appearance" && (
            <div className="bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-7">
              {/* Section 1: Theme */}
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Palette className="w-4 h-4 brand-icon" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                    Theme
                  </h2>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400 mb-4">
                  Choose between high-contrast daylight mode or industrial graphite night mode.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Light */}
                  <div
                    onClick={() => setThemeMode("light")}
                    className={`cursor-pointer rounded-2xl p-4 border-2 transition-all flex flex-col justify-between h-36 ${
                      themeMode === "light"
                        ? "brand-border brand-soft shadow-xs"
                        : "border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700 bg-stone-50/50 dark:bg-stone-900/30"
                    }`}
                  >
                    <div className="w-full h-16 rounded-lg bg-[#FAF9F6] border border-stone-200 p-2 flex gap-2">
                      <div className="w-1/4 h-full bg-[#18181B] rounded-sm" />
                      <div className="w-3/4 space-y-1.5">
                        <div className="h-3 brand-bg rounded-sm w-1/2" />
                        <div className="h-2 bg-stone-200 rounded-sm w-full" />
                        <div className="h-2 bg-stone-200 rounded-sm w-3/4" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">Light</span>
                      {themeMode === "light" && (
                        <div className="w-4 h-4 rounded-full brand-bg flex items-center justify-center">
                          <Check className="w-2.5 h-2.5" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Dark */}
                  <div
                    onClick={() => setThemeMode("dark")}
                    className={`cursor-pointer rounded-2xl p-4 border-2 transition-all flex flex-col justify-between h-36 ${
                      themeMode === "dark"
                        ? "brand-border brand-soft shadow-xs"
                        : "border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700 bg-stone-50/50 dark:bg-stone-900/30"
                    }`}
                  >
                    <div className="w-full h-16 rounded-lg bg-[#0F1013] border border-stone-800 p-2 flex gap-2">
                      <div className="w-1/4 h-full bg-[#18181B] rounded-sm border border-stone-800" />
                      <div className="w-3/4 space-y-1.5">
                        <div className="h-3 brand-bg rounded-sm w-1/2" />
                        <div className="h-2 bg-stone-800 rounded-sm w-full" />
                        <div className="h-2 bg-stone-800 rounded-sm w-3/4" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">Dark</span>
                      {themeMode === "dark" && (
                        <div className="w-4 h-4 rounded-full brand-bg flex items-center justify-center">
                          <Check className="w-2.5 h-2.5" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* System */}
                  <div
                    onClick={() => setThemeMode("system")}
                    className={`cursor-pointer rounded-2xl p-4 border-2 transition-all flex flex-col justify-between h-36 ${
                      themeMode === "system"
                        ? "brand-border brand-soft shadow-xs"
                        : "border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700 bg-stone-50/50 dark:bg-stone-900/30"
                    }`}
                  >
                    <div className="w-full h-16 rounded-lg overflow-hidden border border-stone-300 dark:border-stone-700 flex">
                      <div className="w-1/2 h-full bg-[#FAF9F6] p-1.5 space-y-1">
                        <div className="h-2.5 brand-bg rounded-xs w-3/4" />
                        <div className="h-1.5 bg-stone-200 rounded-xs w-full" />
                      </div>
                      <div className="w-1/2 h-full bg-[#0F1013] p-1.5 space-y-1">
                        <div className="h-2.5 brand-bg rounded-xs w-3/4" />
                        <div className="h-1.5 bg-stone-800 rounded-xs w-full" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">System</span>
                      {themeMode === "system" && (
                        <div className="w-4 h-4 rounded-full brand-bg flex items-center justify-center">
                          <Check className="w-2.5 h-2.5" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Accent Colour */}
              <div className="pt-5 border-t border-stone-100 dark:border-stone-800">
                <h3 className="text-xs font-bold text-slate-900 dark:text-stone-100 mb-1">
                  Accent colour
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mb-3">
                  The background always stays neutral. The accent tints active navigation, primary CTAs, focus rings, and brand highlights.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  {ACCENT_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleAccentChange(c.id)}
                      className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        accentColor === c.id
                          ? "brand-border brand-soft brand-ring shadow-xs"
                          : "border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700"
                      }`}
                    >
                      <div 
                        style={{ backgroundColor: c.hex }} 
                        className="w-3.5 h-3.5 rounded-full shrink-0 flex items-center justify-center shadow-xs border border-black/10 dark:border-white/20"
                      >
                        {accentColor === c.id && <Check className="w-2.5 h-2.5 text-white" />}
                      </div>
                      <div className="text-left">
                        <span className="block text-slate-900 dark:text-white leading-tight">{c.name}</span>
                        <span className="text-[10px] text-stone-400 dark:text-stone-500 font-normal">{c.sub}</span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Live Brand Accent Preview */}
                <div className="mt-4 rounded-xl border border-stone-200/80 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40 overflow-hidden">
                  <div className="h-[2.5px] brand-bg w-full transition-colors duration-200" />
                  <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mr-1">
                        Live preview:
                      </span>
                      <span className="px-3 py-1 rounded-full text-[11px] font-bold brand-bg shadow-2xs">
                        Active Nav
                      </span>
                      <span className="px-3 py-1 rounded-full text-[11px] font-semibold brand-btn shadow-2xs inline-flex items-center gap-1">
                        <Plus className="w-3 h-3" />
                        Primary CTA
                      </span>
                      <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold brand-soft border">
                        Active Tab
                      </span>
                      <span className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-white dark:bg-[#141519] text-slate-700 dark:text-stone-200 border brand-border brand-ring">
                        Focused Input
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="inline-flex h-5 w-9 rounded-full brand-bg p-0.5 items-center justify-end" aria-hidden="true">
                        <span className="h-4 w-4 rounded-full brand-toggle-thumb brand-toggle-thumb-active shadow-xs" />
                      </div>
                      <div className="w-16 h-1.5 bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden" aria-hidden="true">
                        <div className="h-full w-3/4 brand-bg rounded-full" />
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80">
                        Warning Alert
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Density with Live Preview */}
              <div className="pt-5 border-t border-stone-100 dark:border-stone-800 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-stone-100 mb-1">
                    Density
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mb-3">
                    Compact fits more rows on desktop laptops; comfortable is easier on touch-screen tablets on the plant floor.
                  </p>

                  <div className="inline-flex rounded-full p-1 bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-xs mb-4">
                    <button
                      type="button"
                      onClick={() => handleDensityChange("comfortable")}
                      className={`px-4 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${
                        density === "comfortable"
                          ? "brand-bg shadow-xs"
                          : "text-stone-500 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      Comfortable
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDensityChange("compact")}
                      className={`px-4 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${
                        density === "compact"
                          ? "brand-bg shadow-xs"
                          : "text-stone-500 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      Compact
                    </button>
                  </div>

                  <div className="border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden bg-stone-50/50 dark:bg-stone-900/40">
                    <div className="px-3 py-1.5 bg-stone-100/70 dark:bg-stone-800/80 border-b border-stone-200 dark:border-stone-800 text-[10px] uppercase font-bold text-stone-500 tracking-wider">
                      Live Grid Preview ({density})
                    </div>
                    <div className="divide-y divide-stone-200/60 dark:divide-stone-800">
                      {[
                        { code: "WO-2041", name: "Alloy Precision Bracket", qty: "×12", status: "On track" },
                        { code: "WO-2042", name: "TIG Welded Frame Sub-Assembly", qty: "×6", status: "Delayed" },
                        { code: "WO-2043", name: "Industrial Stator Casing", qty: "×4", status: "Ready" }
                      ].map((item) => (
                        <div
                          key={item.code}
                          className={`flex items-center justify-between text-xs transition-all ${
                            density === "compact" ? "py-1.5 px-3" : "py-3 px-3.5"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full brand-bg shrink-0" />
                            <span className="font-mono font-bold text-slate-800 dark:text-stone-200">{item.code}</span>
                            <span className="text-stone-500 dark:text-stone-400 truncate">{item.name}</span>
                          </div>
                          <div className="font-mono text-stone-500 font-semibold">{item.qty}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Section 4: Calendar Weeks Start On */}
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-stone-100 mb-1">
                    Calendar weeks start on
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mb-3">
                    Used by the machine Gantt scheduler, time-off planner, and weekly line capacity.
                  </p>

                  <div className="inline-flex rounded-full p-1 bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setWeekStart("monday");
                        localStorage.setItem("mfg-week-start", "monday");
                        showToast("Week schedule starts on Monday (ISO Standard)");
                      }}
                      className={`px-4 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${
                        weekStart === "monday"
                          ? "brand-bg shadow-xs"
                          : "text-stone-500 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      Monday
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWeekStart("sunday");
                        localStorage.setItem("mfg-week-start", "sunday");
                        showToast("Week schedule starts on Sunday");
                      }}
                      className={`px-4 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${
                        weekStart === "sunday"
                          ? "brand-bg shadow-xs"
                          : "text-stone-500 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      Sunday
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              TAB 5: INTEGRATIONS (SCADA, ERP, TERMINALS)
             ═══════════════════════════════════════════════════════════════════ */}
          {activeTab === "integrations" && (
            <div className="bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-stone-100 dark:border-stone-800">
                <div>
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 brand-icon" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                      Integrations
                    </h2>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    Industrial protocols and external services connected to MfgOps. Disconnecting stops live stream; existing audit logs remain intact.
                  </p>
                </div>
              </div>

              {/* Filter Pills + Search */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="inline-flex rounded-full p-1 bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-xs">
                  {[
                    { id: "all" as const, label: `All ${integrations.length}` },
                    { id: "connected" as const, label: `Connected ${integrations.filter((i) => i.status !== "available").length}` },
                    { id: "available" as const, label: `Available ${integrations.filter((i) => i.status === "available").length}` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setIntegrationsFilter(f.id)}
                      className={`px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                        integrationsFilter === f.id
                          ? "brand-bg shadow-xs"
                          : "text-stone-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search integrations..."
                    className="w-full pl-8 pr-3.5 py-1.5 text-xs rounded-full border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white focus:outline-none brand-focus"
                  />
                </div>
              </div>

              {/* Integrations Grid */}
              {integrationsLoading ? (
                <div className="py-10 text-center text-xs text-stone-500 dark:text-stone-400">
                  Loading integration registry from server...
                </div>
              ) : integrationsError ? (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
                  <span>{integrationsError}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setIntegrationsLoaded(false);
                      setIntegrationsError("");
                      setIntegrationsRefresh((v) => v + 1);
                    }}
                    className="px-3 py-1 rounded-full bg-rose-700 text-white font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredIntegrations.map((item) => (
                    <div
                      key={item.id}
                      className={`border rounded-2xl p-4 flex flex-col justify-between transition-all ${
                        item.status === "attention"
                          ? "border-rose-200/90 dark:border-rose-900/60 bg-rose-50/30 dark:bg-rose-950/20"
                          : "border-stone-200/90 dark:border-stone-800 bg-stone-50/40 dark:bg-stone-900/40"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              item.status === "connected"
                                ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                                : item.status === "attention"
                                ? "bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
                                : "bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 border border-stone-200 dark:border-stone-700"
                            }`}>
                              <Server className="w-4 h-4" />
                            </div>
                            <div>
                              <h3 className="text-xs font-bold text-slate-900 dark:text-stone-100 leading-tight">
                                {item.name}
                              </h3>
                              <span className="text-[10px] text-stone-400 dark:text-stone-500 font-mono">
                                {item.category} · {item.auth_type}
                              </span>
                            </div>
                          </div>

                          {item.status === "connected" && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Connected
                            </span>
                          )}
                          {item.status === "attention" && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              Needs attention
                            </span>
                          )}
                          {item.status === "available" && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-500">
                              Available
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-600 dark:text-stone-400 leading-relaxed mb-2.5">
                          {item.description}
                        </p>

                        {isAdmin && (
                          <div className="flex flex-wrap items-center gap-1.5 mb-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                              item.endpoint_url
                                ? "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800"
                                : "bg-stone-100 dark:bg-stone-800 text-stone-500 border-stone-200 dark:border-stone-700"
                            }`}>
                              {item.endpoint_url ? "Endpoint set" : item.requires_endpoint ? "Endpoint required" : "Inbound ready"}
                            </span>
                            {item.secret_env_var && (
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                                item.env_configured
                                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                                  : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                              }`}>
                                {item.secret_env_var}: {item.env_configured ? "ready" : "unset"}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-stone-400 dark:text-stone-500 font-mono truncate max-w-[180px]">
                          {item.meta}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isAdmin ? (
                            <>
                              <button
                                type="button"
                                disabled={testingIntegrationId === item.id}
                                onClick={() => handleTestIntegration(item)}
                                className="px-2.5 py-1 rounded-full border border-stone-200 dark:border-stone-700 text-xs font-semibold text-slate-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {testingIntegrationId === item.id ? "Testing..." : "Test"}
                              </button>
                              <button
                                type="button"
                                onClick={() => openIntegrationModal(item)}
                                className="px-2.5 py-1 rounded-full border border-stone-200 dark:border-stone-700 text-xs font-semibold text-slate-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                              >
                                Configure
                              </button>
                              {item.status === "connected" && (
                                <button
                                  type="button"
                                  onClick={() => toggleIntegration(item)}
                                  className="px-3 py-1 rounded-full border border-stone-200 dark:border-stone-700 text-xs font-semibold text-slate-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                                >
                                  Disconnect
                                </button>
                              )}
                              {item.status === "attention" && (
                                <button
                                  type="button"
                                  onClick={() => openIntegrationModal(item)}
                                  className="px-3 py-1 rounded-full bg-slate-900 dark:bg-amber-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-amber-500 transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  Reconnect
                                </button>
                              )}
                              {item.status === "available" && (
                                <button
                                  type="button"
                                  onClick={() => toggleIntegration(item)}
                                  className="px-3 py-1 rounded-full bg-slate-900 dark:bg-amber-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-amber-500 transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  Connect
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="text-[10px] font-mono text-stone-400">Admin only</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              TAB 6: DATA EXPORT & RESET
             ═══════════════════════════════════════════════════════════════════ */}
          {activeTab === "data" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left / Center Card: Export everything (xl:col-span-8) */}
              <div className="xl:col-span-8 bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-6 shadow-xs">
                <div className="flex items-center gap-2 mb-1">
                  <Download className="w-4 h-4 text-slate-800 dark:text-stone-200" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                    Export everything
                  </h2>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  One JSON file with every record in this workspace — yours to keep or load elsewhere.
                </p>

                {/* 12 Record Cards Grid (3 rows x 4 columns) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
                  {[
                    { label: "People", count: 22, icon: Users },
                    { label: "Contacts", count: 22, icon: Contact },
                    { label: "Items", count: 30, icon: Package },
                    { label: "Work orders", count: 12, icon: Factory },
                    { label: "Sales orders", count: 18, icon: Tag },
                    { label: "Purchase orders", count: 10, icon: ShoppingCart },
                    { label: "Invoices", count: 10, icon: Receipt },
                    { label: "Journal entries", count: 38, icon: BookOpen },
                    { label: "Shipments", count: 7, icon: Truck },
                    { label: "Stock movements", count: 13, icon: Layers },
                    { label: "Time-off requests", count: 8, icon: Calendar },
                    { label: "Activity", count: 44, icon: Sparkles }
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="bg-stone-50/60 dark:bg-stone-900/40 border border-stone-200/70 dark:border-stone-800 rounded-xl p-3.5 flex flex-col justify-between h-20 transition-all hover:border-stone-300 dark:hover:border-stone-700"
                    >
                      <div className="brand-icon">
                        <item.icon className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-xl font-bold text-slate-900 dark:text-stone-100 leading-none mb-1">
                          {item.count}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                          {item.label}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Footer bar */}
                <div className="pt-4 border-t border-stone-100 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-stone-500 dark:text-stone-400 font-mono">
                    About 70 KB · 234 records · saved in this browser
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const exportBundle = {
                        workspace: profile.tradingName,
                        exportedAt: new Date().toISOString(),
                        metadata: {
                          totalRecords: 234,
                          size: "69.8 KB",
                          format: "JSON-v1.0"
                        },
                        company: profile,
                        permissions,
                        notificationSettings: notifSettings,
                        counts: {
                          people: 22,
                          contacts: 22,
                          items: 30,
                          workOrders: 12,
                          salesOrders: 18,
                          purchaseOrders: 10,
                          invoices: 10,
                          journalEntries: 38,
                          shipments: 7,
                          stockMovements: 13,
                          timeOffRequests: 8,
                          activityLogs: 44
                        }
                      };
                      const blob = new Blob([JSON.stringify(exportBundle, null, 2)], { type: "application/json" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `mfgops-workspace-export-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                      showToast("Export complete: 234 records downloaded as JSON.");
                    }}
                    className="px-4 py-2 rounded-full brand-btn font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download JSON
                  </button>
                </div>
              </div>

              {/* Right Card: Reset demo data (xl:col-span-4) */}
              <div className="xl:col-span-4 bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-6 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <RotateCcw className="w-4 h-4 text-slate-800 dark:text-stone-200" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                      Reset demo data
                    </h2>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    Puts MfgOps back to Wednesday morning: every order, payment, approval and setting you changed is undone.
                  </p>

                  <div className="my-5 p-3.5 bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60 rounded-xl flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-rose-900 dark:text-rose-300 leading-relaxed">
                      <strong>This can&apos;t be undone.</strong> Export first if you want to keep what you&apos;ve done. Your theme choice stays.
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-stone-100 dark:border-stone-800 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isAdmin) {
                        showToast("Access Denied: Only Administrators are authorized to reset system demo data.");
                        return;
                      }
                      if (window.confirm("Reset demo data back to Wednesday morning? Every order, goods receipt, approval, and setting you changed will be undone. Your theme choice stays.")) {
                        localStorage.removeItem("mfg-company-profile");
                        localStorage.removeItem("mfg-permissions-matrix");
                        localStorage.removeItem("mfg-accent-color");
                        localStorage.removeItem("mfg-ui-density");
                        localStorage.removeItem("mfg-week-start");
                        setProfile(DEFAULT_COMPANY);
                        resetPermissions();
                        setAccentColor("amber");
                        document.documentElement.setAttribute("data-accent", "amber");
                        window.dispatchEvent(new CustomEvent("mfg-accent-change", { detail: "amber" }));
                        setDensity("comfortable");
                        setWeekStart("monday");
                        showToast("Workspace demo data restored to Wednesday morning baseline.");
                      }
                    }}
                    className={`px-4 py-2 rounded-full font-semibold text-xs flex items-center gap-1.5 shadow-xs transition-colors ${
                      isAdmin
                        ? "bg-[#B91C1C] hover:bg-[#991B1B] text-white cursor-pointer"
                        : "bg-stone-200 dark:bg-stone-800 text-stone-400 dark:text-stone-500 cursor-not-allowed opacity-80"
                    }`}
                    title={isAdmin ? "Reset everything" : "Administrators only"}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset everything
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* ── Role Members Detail Modal ── */}
      {selectedRoleModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setSelectedRoleModal(null)}
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl shadow-2xl p-6 relative max-h-[85vh] flex flex-col animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-xs ${selectedRoleModal.color}`}>
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-stone-100">
                      {selectedRoleModal.title} Personnel
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-mono text-xs font-bold">
                      {selectedRoleModal.members.length} {selectedRoleModal.members.length === 1 ? "member" : "members"}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    {selectedRoleModal.desc}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedRoleModal(null)}
                className="p-1.5 text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Bar for Members */}
            <div className="pt-3.5 pb-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={roleMemberSearch}
                  onChange={(e) => setRoleMemberSearch(e.target.value)}
                  placeholder={`Search ${selectedRoleModal.title} by name, employee ID, or position...`}
                  className="w-full pl-8 pr-3.5 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white focus:outline-none brand-focus"
                />
              </div>
            </div>

            {/* Members List (Scrollable) */}
            <div className="flex-1 overflow-y-auto space-y-2.5 py-2 pr-1 divide-y divide-stone-100 dark:divide-stone-800/60">
              {selectedRoleModal.members
                .filter((m) => {
                  if (!roleMemberSearch.trim()) return true;
                  const q = (roleMemberSearch || "").toLowerCase();
                  return (
                    (m.name || "").toLowerCase().includes(q) ||
                    (m.employeeId || "").toLowerCase().includes(q) ||
                    (m.jobTitle || "").toLowerCase().includes(q) ||
                    (m.department || "").toLowerCase().includes(q) ||
                    (m.email || "").toLowerCase().includes(q) ||
                    (m.workCenter || "").toLowerCase().includes(q)
                  );
                })
                .map((m) => (
                  <div
                    key={m.id}
                    className="pt-2.5 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl hover:bg-stone-50/80 dark:hover:bg-stone-900/50 transition-colors border border-transparent hover:border-stone-200/60 dark:hover:border-stone-800"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Avatar with status indicator dot */}
                      <div className="relative shrink-0">
                        <div className="w-9 h-9 rounded-full bg-slate-900 dark:bg-stone-700 text-white font-bold text-xs flex items-center justify-center border border-stone-300 dark:border-stone-600 shadow-2xs">
                          {m.initials}
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-[#18181B] ${
                            m.status === "present"
                              ? "bg-emerald-500"
                              : m.status === "remote"
                              ? "bg-amber-500"
                              : "bg-stone-400"
                          }`}
                          title={`Status: ${m.status}`}
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                            {m.name}
                          </span>
                          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 rounded-sm">
                            {m.employeeId}
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase tracking-wider ${
                              m.status === "present"
                                ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80"
                                : m.status === "remote"
                                ? "bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/80"
                                : "bg-stone-100 dark:bg-stone-800 text-stone-500"
                            }`}
                          >
                            {m.status}
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400 mt-0.5 truncate">
                          {m.jobTitle}
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-stone-400 flex items-center gap-2 mt-0.5 flex-wrap">
                          <span>{m.department}</span>
                          <span>•</span>
                          <span className="truncate">{m.workCenter}</span>
                          <span>•</span>
                          <span className="font-mono">{m.shift}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center sm:flex-col sm:items-end justify-between shrink-0 gap-1 pt-1 sm:pt-0 border-t sm:border-t-0 border-stone-100 dark:border-stone-800">
                      <span className="text-[10px] font-mono text-stone-400 dark:text-stone-500">
                        {m.email}
                      </span>
                      <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium">
                        Tenure: <span className="font-mono text-slate-700 dark:text-stone-300 font-semibold">{m.tenure}</span>
                      </span>
                    </div>
                  </div>
                ))}

              {selectedRoleModal.members.filter((m) => {
                if (!roleMemberSearch.trim()) return true;
                const q = (roleMemberSearch || "").toLowerCase();
                return (
                  (m.name || "").toLowerCase().includes(q) ||
                  (m.employeeId || "").toLowerCase().includes(q) ||
                  (m.jobTitle || "").toLowerCase().includes(q)
                );
              }).length === 0 && (
                <div className="py-8 text-center text-xs text-stone-400">
                  No personnel matching &ldquo;{roleMemberSearch}&rdquo; in {selectedRoleModal.title}.
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setSelectedRoleModal(null);
                  navigate("/staff");
                }}
                className="text-xs text-stone-600 dark:text-stone-300 hover:text-amber-600 dark:hover:text-amber-400 font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Open in Staff Directory</span>
                <ExternalLink className="w-3 h-3 opacity-70" />
              </button>

              <button
                type="button"
                onClick={() => setSelectedRoleModal(null)}
                className="px-4 py-1.5 rounded-full bg-slate-900 dark:bg-amber-600 hover:bg-slate-800 dark:hover:bg-amber-500 text-white font-semibold text-xs shadow-xs transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Assign a Role Modal (Exact Reference UI) ── */}
      {assignRoleModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setAssignRoleModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-3xl shadow-2xl p-7 relative animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-stone-100">
                  Assign a role
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 leading-relaxed">
                  A person holds one role. Moving them takes effect at their next page load.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignRoleModalOpen(false)}
                className="w-8 h-8 rounded-full border border-stone-200 dark:border-stone-700 flex items-center justify-center text-stone-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer shrink-0 ml-3"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAssignRoleModalOpen(false);
                showToast(`Role updated: ${assignedPerson.split("·")[0].trim()} has been assigned to ${assignedRole}. Takes effect at next page load.`);
              }}
              className="space-y-4"
            >
              {/* Field 1: Person */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1.5">
                  Person
                </label>
                <div className="relative">
                  <select
                    value={assignedPerson}
                    onChange={(e) => setAssignedPerson(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white font-medium focus:outline-none brand-focus appearance-none pr-9 cursor-pointer"
                  >
                    <option value="Sam Whitfield · Showroom associate">Sam Whitfield · Showroom associate</option>
                    <option value="Sam Whitfield · Automation & Maintenance Tech">Sam Whitfield · Automation & Maintenance Tech</option>
                    <option value="Marcus Vance · Plant Operations Supervisor">Marcus Vance · Plant Operations Supervisor</option>
                    <option value="Marcus Gallagher · Plant Operations Manager">Marcus Gallagher · Plant Operations Manager</option>
                    <option value="Victoria Park · Deputy Superintendent">Victoria Park · Deputy Superintendent</option>
                    <option value="Priya Sharma · Sourcing Lead">Priya Sharma · Sourcing Lead</option>
                    <option value="Eric Lin · Vendor Relations Specialist">Eric Lin · Vendor Relations Specialist</option>
                    <option value="Taufik Nugroho · Direct Materials Buyer">Taufik Nugroho · Direct Materials Buyer</option>
                    <option value="Kenji Watanabe · Strategic Commodity Lead">Kenji Watanabe · Strategic Commodity Lead</option>
                    <option value="William Ibrahim · Warehouse Logistics Supervisor">William Ibrahim · Warehouse Logistics Supervisor</option>
                    <option value="James Chen · Inbound Goods Receipt Clerk">James Chen · Inbound Goods Receipt Clerk</option>
                    <option value="Devi Kuncoro · FIFO Stock Controller">Devi Kuncoro · FIFO Stock Controller</option>
                    <option value="Tomás Silva · Shipping Coordinator">Tomás Silva · Shipping Coordinator</option>
                    <option value="Ravi Patel · Customs Compliance Officer">Ravi Patel · Customs Compliance Officer</option>
                    <option value="Yusuf Kaya · Heavy Material Handler">Yusuf Kaya · Heavy Material Handler</option>
                    <option value="Oliver Fischer · Stamping Press Operator">Oliver Fischer · Stamping Press Operator</option>
                    <option value="Tommy Lawson · TIG Welding Tech">Tommy Lawson · TIG Welding Tech</option>
                    <option value="Reza Pratama · Final Assembly Operator">Reza Pratama · Final Assembly Operator</option>
                    <option value="Felix Wagner · CNC Tube Bending Specialist">Felix Wagner · CNC Tube Bending Specialist</option>
                    <option value="Aiko Tanaka · Refrigerant Brazing Lead">Aiko Tanaka · Refrigerant Brazing Lead</option>
                    <option value="Jonas Berg · Vacuum & Charging Tech">Jonas Berg · Vacuum & Charging Tech</option>
                    <option value="Lena Vogel · Inverter Drive Specialist">Lena Vogel · Inverter Drive Specialist</option>
                    <option value="Kwame Mensah · PU Foam Injection Tech">Kwame Mensah · PU Foam Injection Tech</option>
                    <option value="Bo Andersen · Washer Drum Mechanics Lead">Bo Andersen · Washer Drum Mechanics Lead</option>
                    <option value="Diego Alvarez · Motor Integration Tech">Diego Alvarez · Motor Integration Tech</option>
                    <option value="Amara Okafor · SMT Cleanroom Lead">Amara Okafor · SMT Cleanroom Lead</option>
                    <option value="Hana Kim · Display Optical Bonding Tech">Hana Kim · Display Optical Bonding Tech</option>
                    <option value="Quinn Caldwell · Head of Quality Assurance">Quinn Caldwell · Head of Quality Assurance</option>
                    <option value="Elena Rostova · QC Tolerance Inspector">Elena Rostova · QC Tolerance Inspector</option>
                    <option value="Satria Vardhan · Electrical Safety Inspector">Satria Vardhan · Electrical Safety Inspector</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Field 2: Role */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1.5">
                  Role
                </label>
                <div className="relative">
                  <select
                    value={assignedRole}
                    onChange={(e) => setAssignedRole(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white font-medium focus:outline-none brand-focus appearance-none pr-9 cursor-pointer"
                  >
                    <option value="Sales & showroom">Sales & showroom</option>
                    <option value="Shop Floor">Shop Floor</option>
                    <option value="Administrator">Administrator</option>
                    <option value="Plant Manager">Plant Manager</option>
                    <option value="Purchasing">Purchasing</option>
                    <option value="Warehouse">Warehouse</option>
                    <option value="Quality Control">Quality Control</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Buttons */}
              <div className="mt-8 pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAssignRoleModalOpen(false)}
                  className="px-5 py-2 rounded-full border border-stone-200 dark:border-stone-700 text-xs font-semibold text-slate-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-full bg-slate-950 dark:bg-white text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-stone-100 font-semibold text-xs shadow-xs transition-colors cursor-pointer"
                >
                  Assign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: CREATE SYSTEM USER ACCOUNT ── */}
      {createUserOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#18181B] border border-stone-200 dark:border-stone-800 rounded-3xl p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-stone-100">
                  Add System Login Account
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  Creates a new bcrypt-authenticated user stored in PostgreSQL.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateUserOpen(false)}
                className="w-8 h-8 rounded-full border border-stone-200 dark:border-stone-700 flex items-center justify-center text-stone-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {userFormError && (
              <div className="mb-3 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs border border-red-200 dark:border-red-900">
                {userFormError}
              </div>
            )}

            <form onSubmit={handleCreateUserSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newUserForm.name}
                  onChange={(e) => setNewUserForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Budi Santoso"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">Work Email</label>
                <input
                  type="email"
                  required
                  value={newUserForm.email}
                  onChange={(e) => setNewUserForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="budi@company.co.id"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">Role</label>
                <select
                  required
                  value={newUserForm.role_id}
                  onChange={(e) => setNewUserForm((f) => ({ ...f, role_id: e.target.value }))}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white"
                >
                  {systemRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">Initial Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newUserForm.password}
                  onChange={(e) => setNewUserForm((f) => ({ ...f, password: e.target.value }))}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateUserOpen(false)}
                  className="px-4 py-2 rounded-full border border-stone-200 dark:border-stone-700 text-xs font-semibold text-slate-700 dark:text-stone-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={userSubmitting}
                  className="px-5 py-2 rounded-full bg-slate-950 dark:bg-white text-white dark:text-slate-950 font-semibold text-xs cursor-pointer disabled:opacity-50"
                >
                  {userSubmitting ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: CONFIGURE INTEGRATION CONNECTOR ── */}
      {editingIntegration && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setEditingIntegration(null)}
        >
          <div
            className="bg-white dark:bg-[#18181B] border border-stone-200 dark:border-stone-800 rounded-3xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-stone-100">
                  Configure {editingIntegration.name}
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  Stored in PostgreSQL ({editingIntegration.category} · {editingIntegration.auth_type}). Secrets stay in server env vars.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingIntegration(null)}
                className="w-8 h-8 rounded-full border border-stone-200 dark:border-stone-700 flex items-center justify-center text-stone-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {integrationFormError && (
              <div className="mb-3 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs border border-red-200 dark:border-red-900">
                {integrationFormError}
              </div>
            )}

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                  Endpoint URL {editingIntegration.requires_endpoint ? "(Required to connect)" : "(Optional)"}
                </label>
                <input
                  type="text"
                  value={integrationForm.endpoint_url}
                  onChange={(e) => setIntegrationForm((f) => ({ ...f, endpoint_url: e.target.value }))}
                  placeholder="https://hooks.example.com/... or opc.tcp://10.0.1.25:4840"
                  className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                  Secret Environment Variable Name
                </label>
                <input
                  type="text"
                  value={integrationForm.secret_env_var}
                  onChange={(e) =>
                    setIntegrationForm((f) => ({ ...f, secret_env_var: e.target.value.toUpperCase() }))
                  }
                  placeholder="e.g. ALERT_WEBHOOK_SECRET"
                  className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white"
                />
                <p className="text-[10px] text-stone-400 mt-1">
                  Server checks <code className="font-mono">process.env[NAME]</code> without storing raw secrets in the database.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                  Connector Parameters (JSON)
                </label>
                <textarea
                  rows={4}
                  value={integrationForm.config_json}
                  onChange={(e) => setIntegrationForm((f) => ({ ...f, config_json: e.target.value }))}
                  className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/60 text-slate-900 dark:text-white"
                />
              </div>

              {(editingIntegration.id === "barcode-rfid" ||
                editingIntegration.id === "weigh-scale" ||
                editingIntegration.id === "opc-ua" ||
                editingIntegration.id === "bi-data-lake") && (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/50 p-3 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-700 dark:text-stone-200">
                    {editingIntegration.id === "bi-data-lake"
                      ? "BI Read-Only Feed Endpoint"
                      : "Inbound Ingestion Endpoint"}
                  </div>
                  <div className="text-[11px] font-mono text-sky-700 dark:text-sky-300 break-all">
                    {editingIntegration.id === "bi-data-lake"
                      ? "GET /api/integrations/bi/feed?dataset=summary&range=30d"
                      : `POST /api/integrations/ingest/${editingIntegration.id}`}
                  </div>
                  <div className="text-[10px] font-mono text-stone-500 dark:text-stone-400">
                    Header: X-API-Key: &lt;process.env.{editingIntegration.secret_env_var || "INTEGRATION_API_KEY"}&gt;
                  </div>
                  {editingIntegration.id !== "bi-data-lake" && (
                    <pre className="text-[10px] font-mono text-slate-600 dark:text-stone-300 bg-white/80 dark:bg-stone-950/60 rounded-lg p-2 overflow-x-auto border border-stone-200/70 dark:border-stone-800">
{editingIntegration.id === "opc-ua"
  ? `{ "action": "production_output", "prodo_id": "<uuid>", "actual_quantity": 50 }`
  : `{ "action": "inventory_receipt", "sku": "MAT-COP-001", "quantity": 25, "reference_id": "DOCK-2" }`}
                    </pre>
                  )}
                </div>
              )}

              <div className="pt-1">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-stone-300">
                    Recent Delivery & Test Logs
                  </span>
                  <button
                    type="button"
                    disabled={testingIntegrationId === editingIntegration.id}
                    onClick={() => handleTestIntegration(editingIntegration)}
                    className="px-2.5 py-1 rounded-full border border-stone-200 dark:border-stone-700 text-[11px] font-semibold text-slate-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer disabled:opacity-50"
                  >
                    {testingIntegrationId === editingIntegration.id ? "Testing..." : "Test Saved Target"}
                  </button>
                </div>
                <div className="max-h-28 overflow-y-auto rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-900/50 p-2 space-y-1">
                  {integrationEventsLoading ? (
                    <div className="text-[11px] text-stone-400 px-1 py-1">Loading delivery history...</div>
                  ) : integrationEvents.length === 0 ? (
                    <div className="text-[11px] text-stone-400 px-1 py-1">No test or webhook deliveries recorded yet.</div>
                  ) : (
                    integrationEvents.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between gap-2 text-[11px] px-1.5 py-1 rounded-lg bg-white/70 dark:bg-stone-950/40">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold ${
                            ev.status === "success"
                              ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300"
                              : "bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300"
                          }`}>
                            {ev.status}
                          </span>
                          <span className="font-mono text-slate-700 dark:text-stone-300 truncate">
                            {ev.event_type}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-stone-400 shrink-0">
                          {ev.http_status ? `HTTP ${ev.http_status}` : ev.direction}
                          {ev.latency_ms !== null ? ` · ${ev.latency_ms}ms` : ""}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingIntegration(null)}
                  className="px-4 py-2 rounded-full border border-stone-200 dark:border-stone-700 text-xs font-semibold text-slate-700 dark:text-stone-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={integrationSubmitting}
                  onClick={() => handleSaveIntegrationConfig(false)}
                  className="px-4 py-2 rounded-full border border-stone-300 dark:border-stone-700 text-xs font-semibold text-slate-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer disabled:opacity-50"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={integrationSubmitting}
                  onClick={() => handleSaveIntegrationConfig(true)}
                  className="px-5 py-2 rounded-full bg-slate-950 dark:bg-white text-white dark:text-slate-950 font-semibold text-xs cursor-pointer disabled:opacity-50"
                >
                  {integrationSubmitting ? "Saving..." : "Save & Connect"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
