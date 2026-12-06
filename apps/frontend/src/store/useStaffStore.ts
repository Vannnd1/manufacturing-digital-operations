import { create } from "zustand";
import {
  getShiftPhase,
  parseShiftWindow,
  type FloorStatus,
  type StaffManualOverride,
} from "../utils/shiftStatus";

export type { FloorStatus };

export type StaffDepartment =
  | "Plant Operations"
  | "AC Manufacturing"
  | "Refrigerator Line"
  | "Washing Machine Line"
  | "Display & TV Line"
  | "Quality Assurance"
  | "Warehouse & Logistics"
  | "Procurement & Sourcing"
  | "Plant Engineering"
  | "Finance";

export const STAFF_DEPARTMENTS: StaffDepartment[] = [
  "AC Manufacturing",
  "Refrigerator Line",
  "Washing Machine Line",
  "Display & TV Line",
  "Quality Assurance",
  "Warehouse & Logistics",
  "Procurement & Sourcing",
  "Plant Operations",
  "Plant Engineering",
  "Finance",
];

export const SHIFT_PRESETS = [
  "General Shift (08:00 – 17:00 WIB)",
  "Shift 1 (07:00 – 15:30 WIB)",
  "Shift 2 (15:30 – 23:00 WIB)",
  "Shift 3 (23:00 – 07:00 WIB)",
] as const;

export interface StaffMember {
  id: string;
  employeeId: string;
  name: string;
  role: string;
  department: StaffDepartment;
  workCenter: string;
  shift: string;
  initials: string;
  avatarBg: string; // Tailwind bg class
  status: FloorStatus;
  statusText: string;
  manualOverride?: StaffManualOverride;
  skills: string[];
  certifications: string[];
  location: string;
  tenure: string;
  badge?: "You" | "Part-time" | "Contractor";
  profileCustomized?: boolean;
}

export type StaffProfileUpdate = Partial<
  Pick<
    StaffMember,
    | "employeeId"
    | "name"
    | "role"
    | "department"
    | "workCenter"
    | "shift"
    | "location"
    | "tenure"
    | "skills"
    | "certifications"
    | "badge"
  >
>;

export interface NewStaffInput {
  employeeId: string;
  name: string;
  role: string;
  department: StaffDepartment;
  workCenter: string;
  shift: string;
  location: string;
  tenure: string;
  skills: string[];
  certifications: string[];
  badge?: "You" | "Part-time" | "Contractor";
}

const AVATAR_BG_PALETTE = [
  "bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200",
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200",
  "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200",
  "bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200",
  "bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200",
  "bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200",
] as const;

function persistStaff(staff: StaffMember[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(staff));
  } catch {
    // ignore storage quota errors
  }
}

function computeInitials(name: string, fallback = "ST"): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return initials || fallback;
}

const DEFAULT_STAFF: StaffMember[] = [
  {
    id: "st-1",
    employeeId: "PMI-OPS-001",
    name: "Lead Operations Admin",
    role: "Plant Operations Supervisor",
    department: "Plant Operations",
    workCenter: "Central Control & MES Dispatch",
    shift: "General Shift (08:00 – 17:00 WIB)",
    initials: "LA",
    avatarBg: "bg-slate-900 text-white dark:bg-amber-600 dark:text-white",
    status: "present",
    statusText: "In since 7:00 AM",
    skills: ["MES Administration", "Line Balancing", "Production Dispatch", "Kaizen"],
    certifications: ["ISO 9001 Lead Auditor", "Six Sigma Green Belt"],
    location: "Main Plant · Control Center",
    tenure: "5.0 yrs",
    badge: "You",
  },
  {
    id: "st-2",
    employeeId: "PMI-AC-002",
    name: "Felix Wagner",
    role: "AC Tooling & Forming Specialist",
    department: "AC Manufacturing",
    workCenter: "WC-AC-01 · AC Tube Bending & Heat Exchanger",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "FW",
    avatarBg: "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200",
    status: "present",
    statusText: "In since 7:15 AM",
    skills: ["CNC Tube Bending", "Fin Expansion", "Hairpin Bending", "Dimensional QA"],
    certifications: ["CNC Master Operator", "Hydraulic Press Level 2"],
    location: "Plant 1 · AC Split Bay 1",
    tenure: "4.1 yrs",
  },
  {
    id: "st-3",
    employeeId: "PMI-AC-003",
    name: "Aiko Tanaka",
    role: "Refrigerant Brazing Lead",
    department: "AC Manufacturing",
    workCenter: "WC-AC-01 · AC Tube Bending & Heat Exchanger",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "AT",
    avatarBg: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
    status: "present",
    statusText: "In since 7:14 AM",
    skills: ["Hermetic Copper Brazing", "Silver Solder Alloy", "Nitrogen Purging"],
    certifications: ["AWS D1.3 Sheet Welding", "EPA 608 Universal Brazing"],
    location: "Plant 1 · AC Split Bay 1",
    tenure: "3.1 yrs",
  },
  {
    id: "st-4",
    employeeId: "PMI-AC-004",
    name: "Jonas Berg",
    role: "Refrigerant Charging & Vacuum Tech",
    department: "AC Manufacturing",
    workCenter: "WC-AC-02 · Inverter & Refrigerant Vacuum Bay",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "JB",
    avatarBg: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
    status: "present",
    statusText: "In since 7:30 AM",
    skills: ["R32 Freon Charging", "Deep Vacuum Evacuation", "Ultrasonic Sniffing"],
    certifications: ["EPA 608 Universal", "F-Gas Safety Standard"],
    location: "Plant 1 · AC Split Bay 2",
    tenure: "1.8 yrs",
  },
  {
    id: "st-5",
    employeeId: "PMI-AC-005",
    name: "Lena Vogel",
    role: "Inverter Drive & PCB Specialist",
    department: "AC Manufacturing",
    workCenter: "WC-AC-02 · Inverter & Refrigerant Vacuum Bay",
    shift: "Shift 2 (15:30 – 23:00 WIB)",
    initials: "LV",
    avatarBg: "bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200",
    status: "present",
    statusText: "Shift 2 Active",
    skills: ["Inverter PCB Harness", "DC Compressor Tuning", "EMC Grounding", "Acoustic Check"],
    certifications: ["IPC-A-610 Specialist", "Hi-Pot Safety Gate"],
    location: "Plant 1 · AC Split Bay 2",
    tenure: "2.7 yrs",
  },
  {
    id: "st-6",
    employeeId: "PMI-RF-006",
    name: "Mateo Ruiz",
    role: "Refrigerator Line Supervisor",
    department: "Refrigerator Line",
    workCenter: "WC-RF-01 · Refrigerator Cabinet & PU Foaming",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "MR",
    avatarBg: "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200",
    status: "present",
    statusText: "In since 7:05 AM",
    skills: ["Cabinet Roll Forming", "HIPS Liner Vacuuming", "PU Foam Injection", "Die Setup"],
    certifications: ["ISO 9001 Process Lead", "Sheet Stamping Master"],
    location: "Plant 2 · Refrigerator Line A",
    tenure: "6.6 yrs",
  },
  {
    id: "st-7",
    employeeId: "PMI-RF-007",
    name: "Kwame Mensah",
    role: "Rigid PU Foam Injection Tech",
    department: "Refrigerator Line",
    workCenter: "WC-RF-01 · Refrigerator Cabinet & PU Foaming",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "KM",
    avatarBg: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
    status: "present",
    statusText: "In since 7:20 AM",
    skills: ["PU Foam High-Pressure Metering", "Thermal Conductivity Check", "Door Gasket Seal"],
    certifications: ["Chemical Safety Hazard A", "Pressure Vessel Level 1"],
    location: "Plant 2 · Refrigerator Line A",
    tenure: "2.1 yrs",
  },
  {
    id: "st-8",
    employeeId: "PMI-WM-008",
    name: "Bo Andersen",
    role: "Washer Drum & Mechanics Lead",
    department: "Washing Machine Line",
    workCenter: "WC-WM-01 · Washing Machine Drum & Motor Integration",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "BA",
    avatarBg: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
    status: "present",
    statusText: "In since 7:10 AM",
    skills: ["Stainless Drum Seaming", "Flange Riveting", "PP Tub Injection", "Centrifugal Balance"],
    certifications: ["Rotary Dynamic Balance ISO 1940", "Injection Mold Setup"],
    location: "Plant 2 · Washing Machine Bay",
    tenure: "2.4 yrs",
  },
  {
    id: "st-9",
    employeeId: "PMI-WM-009",
    name: "Diego Alvarez",
    role: "BLDC Motor & Suspension Assembly",
    department: "Washing Machine Line",
    workCenter: "WC-WM-01 · Washing Machine Drum & Motor Integration",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "DA",
    avatarBg: "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200",
    status: "present",
    statusText: "In since 7:25 AM",
    skills: ["BLDC Motor Mount", "Vibration Damper Tuning", "Water Flow Test", "Torque Spec"],
    certifications: ["Calibrated Torque Spec Tech"],
    location: "Plant 2 · Washing Machine Bay",
    tenure: "1.1 yrs",
  },
  {
    id: "st-10",
    employeeId: "PMI-TV-010",
    name: "Amara Okafor",
    role: "SMT Mainboard Cleanroom Lead",
    department: "Display & TV Line",
    workCenter: "WC-TV-01 · SMT & Display Panel Lamination",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "AO",
    avatarBg: "bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-200",
    status: "present",
    statusText: "In since 7:00 AM",
    skills: ["SMT Pick & Place", "AOI Optical Inspection", "Reflow Oven Profiling", "ESD Class 0"],
    certifications: ["IPC-A-610 Class 3 Trainer", "ESD Coordinator"],
    location: "Plant 3 · Cleanroom Bay 1",
    tenure: "3.5 yrs",
  },
  {
    id: "st-11",
    employeeId: "PMI-TV-011",
    name: "Hana Kim",
    role: "Display Panel & Optical Bonding Tech",
    department: "Display & TV Line",
    workCenter: "WC-TV-01 · SMT & Display Panel Lamination",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "HK",
    avatarBg: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
    status: "present",
    statusText: "In since 7:15 AM",
    skills: ["Open-Cell Panel Bonding", "Backlight Matrix Lamination", "Pixel Uniformity QA"],
    certifications: ["Cleanroom Class 1000 Operator", "Colorimetry Calibration"],
    location: "Plant 3 · Cleanroom Bay 1",
    tenure: "2.0 yrs",
  },
  {
    id: "st-12",
    employeeId: "PMI-QAC-012",
    name: "Rendra Setiawan",
    role: "Head of Quality Assurance (QA)",
    department: "Quality Assurance",
    workCenter: "WC-QC-01 · High-Voltage Dielectric Gate",
    shift: "General Shift (08:00 – 17:00 WIB)",
    initials: "RS",
    avatarBg: "bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200",
    status: "present",
    statusText: "In since 7:45 AM",
    skills: ["SNI / IEC Standard Compliance", "Dielectric Hi-Pot Safety", "Acoustic Noise dBA", "Six Sigma"],
    certifications: ["ISO 9001/14001 Lead Auditor", "Six Sigma Black Belt"],
    location: "Central QC Testing Lab",
    tenure: "7.2 yrs",
  },
  {
    id: "st-13",
    employeeId: "PMI-QAC-013",
    name: "Dewi Anggraini",
    role: "Electrical Safety & Dielectric Inspector",
    department: "Quality Assurance",
    workCenter: "WC-QC-01 · High-Voltage Dielectric Gate",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "DA",
    avatarBg: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
    status: "present",
    statusText: "In since 7:10 AM",
    skills: ["Hi-Pot Dielectric Insulation", "Earth Continuity Test", "Leakage Current Check"],
    certifications: ["IEC 60335 Safety Gate", "High-Voltage Level 2"],
    location: "Central QC Testing Lab",
    tenure: "3.4 yrs",
  },
  {
    id: "st-14",
    employeeId: "PMI-LOG-014",
    name: "Tomás Silva",
    role: "Warehouse Logistics Supervisor",
    department: "Warehouse & Logistics",
    workCenter: "Warehouse Bay 1 · Raw Material Hub",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "TS",
    avatarBg: "bg-stone-200 text-stone-900 dark:bg-stone-800 dark:text-stone-200",
    status: "present",
    statusText: "In since 7:12 AM",
    skills: ["Inventory Replenishment", "Customs HS Tracking", "FIFO Storage Management"],
    certifications: ["WMS Lead", "Hazardous Material Handler"],
    location: "Logistics Hub Bay 1",
    tenure: "3.7 yrs",
  },
  {
    id: "st-15",
    employeeId: "PMI-LOG-015",
    name: "Ravi Patel",
    role: "Customs & Trade Compliance Officer",
    department: "Warehouse & Logistics",
    workCenter: "Warehouse Bay 2 · Bonded Customs Zone",
    shift: "General Shift (08:00 – 17:00 WIB)",
    initials: "RP",
    avatarBg: "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200",
    status: "present",
    statusText: "In since 7:50 AM",
    skills: ["BTKI/HS Code Compliance", "Customs Declaration (BC 2.0)", "Freight Audit"],
    certifications: ["Customs Broker License (PPJK)", "Trade Compliance Specialist"],
    location: "Logistics Hub Bay 2",
    tenure: "1.5 yrs",
  },
  {
    id: "st-16",
    employeeId: "PMI-LOG-016",
    name: "Yusuf Kaya",
    role: "Heavy Material Handler & Driver",
    department: "Warehouse & Logistics",
    workCenter: "Warehouse Bay 3 · Heavy Coil Staging",
    shift: "Shift 1 (07:00 – 15:30 WIB)",
    initials: "YK",
    avatarBg: "bg-stone-300 text-stone-900 dark:bg-stone-700 dark:text-stone-200",
    status: "present",
    statusText: "In since 7:00 AM",
    skills: ["Overhead Crane Staging", "Forklift 5-Ton Operations", "Steel Coil Stacking"],
    certifications: ["SIO Crane Class A", "SIO Forklift Operator"],
    location: "Logistics Hub Bay 3",
    tenure: "10 mo",
  },
  {
    id: "st-17",
    employeeId: "PMI-PRC-017",
    name: "Grace Liu",
    role: "Procurement & Sourcing Manager",
    department: "Procurement & Sourcing",
    workCenter: "Procurement Operations",
    shift: "General Shift (08:00 – 17:00 WIB)",
    initials: "GL",
    avatarBg: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
    status: "present",
    statusText: "In since 7:40 AM",
    skills: ["Strategic Raw Material Sourcing", "Supplier Evaluation", "BOM Price Forecasting"],
    certifications: ["CPIM APICS", "Contract Negotiation Lead"],
    location: "Administrative Office",
    tenure: "4.4 yrs",
  },
  {
    id: "st-18",
    employeeId: "PMI-PRC-018",
    name: "Elif Demir",
    role: "Vendor Relations & PO Specialist",
    department: "Procurement & Sourcing",
    workCenter: "Procurement Operations",
    shift: "General Shift (08:00 – 17:00 WIB)",
    initials: "ED",
    avatarBg: "bg-pink-100 text-pink-900 dark:bg-pink-950 dark:text-pink-200",
    status: "remote",
    statusText: "Supplier Audit (Nippon Steel)",
    skills: ["PO Tracking", "Supplier Quality Agreements", "ERP Procurement"],
    certifications: ["Certified Procurement Professional"],
    location: "Supplier Field Audit",
    tenure: "1.3 yrs",
  },
  {
    id: "st-19",
    employeeId: "PMI-OPS-019",
    name: "Inès Moreau",
    role: "Master Production Scheduler (MPS)",
    department: "Plant Operations",
    workCenter: "Central Control & MES Dispatch",
    shift: "General Shift (08:00 – 17:00 WIB)",
    initials: "IM",
    avatarBg: "bg-lime-100 text-lime-900 dark:bg-lime-950 dark:text-lime-200",
    status: "present",
    statusText: "In since 7:35 AM",
    skills: ["Gantt Sequenced Scheduling", "Capacity Planning", "OEE Optimization"],
    certifications: ["APICS CSCP", "OEE Specialist"],
    location: "Central Control Office",
    tenure: "2.8 yrs",
  },
  {
    id: "st-20",
    employeeId: "PMI-ENG-020",
    name: "Sam Whitfield",
    role: "Automation & Maintenance Tech",
    department: "Plant Engineering",
    workCenter: "Plant Tooling & Maintenance Bay",
    shift: "Shift 2 (15:30 – 23:00 WIB)",
    initials: "SW",
    avatarBg: "bg-yellow-100 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-200",
    status: "present",
    statusText: "Shift 2 Active",
    skills: ["Omron & Panasonic PLC", "Robotic Arm Calibration", "Hydraulics Maintenance"],
    certifications: ["PLC Automation Level 3", "Lockout/Tagout (LOTO)"],
    location: "Maintenance Workshop",
    tenure: "2.1 yrs",
  },
  {
    id: "st-21",
    employeeId: "PMI-FIN-021",
    name: "Priya Raman",
    role: "Plant Cost Accountant Lead",
    department: "Finance",
    workCenter: "Plant Administration",
    shift: "General Shift (08:00 – 17:00 WIB)",
    initials: "PR",
    avatarBg: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
    status: "present",
    statusText: "In since 8:15 AM",
    skills: ["Standard Cost Variance", "BOM Valuation", "ERP Financial Reporting"],
    certifications: ["CPA", "SAP ERP Finance"],
    location: "Administrative Office",
    tenure: "4.7 yrs",
  },
  {
    id: "st-22",
    employeeId: "PMI-EHS-022",
    name: "Zoe Martin",
    role: "Plant EHS & Safety Specialist",
    department: "Plant Operations",
    workCenter: "Central Safety & EHS Desk",
    shift: "General Shift (08:00 – 17:00 WIB)",
    initials: "ZM",
    avatarBg: "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200",
    status: "leave",
    statusText: "On leave (Annual Leave)",
    skills: ["SMK3 Occupational Safety", "Incident Investigation", "Ergonomics Assessment"],
    certifications: ["Ahli K3 Umum Kemenaker", "ISO 45001 Auditor"],
    location: "Administrative Office",
    tenure: "2.4 yrs",
  },
  {
    id: "st-23",
    employeeId: "PMI-ENG-023",
    name: "Nadia Kusuma",
    role: "Night Utility & CNC Monitor",
    department: "Plant Engineering",
    workCenter: "Plant Tooling & Maintenance Bay",
    shift: "Shift 3 (23:00 – 07:00 WIB)",
    initials: "NK",
    avatarBg: "bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200",
    status: "present",
    statusText: "Shift 3 Night Active",
    skills: ["24h Chiller & Boiler PLC", "Night Preventive Rounds", "Emergency Power Switchgear"],
    certifications: ["PLC Automation Level 2", "Lockout/Tagout (LOTO)"],
    location: "Plant 1 · Utility Control",
    tenure: "3.2 yrs",
  },
  {
    id: "st-24",
    employeeId: "PMI-TV-024",
    name: "Kenji Sato",
    role: "Night SMT Automated Line Operator",
    department: "Display & TV Line",
    workCenter: "WC-TV-01 · SMT & Display Panel Lamination",
    shift: "Shift 3 (23:00 – 07:00 WIB)",
    initials: "KS",
    avatarBg: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200",
    status: "present",
    statusText: "Shift 3 Night Active",
    skills: ["SMT Auto-Feeder Reload", "AOI Night Batch Check", "Reflow Thermal Monitoring"],
    certifications: ["IPC-A-610 Class 3", "ESD Coordinator"],
    location: "Plant 3 · Cleanroom Bay 1",
    tenure: "2.9 yrs",
  },
  {
    id: "st-25",
    employeeId: "PMI-QAC-025",
    name: "Budi Santoso",
    role: "Night Shift QC & Safety Watch",
    department: "Quality Assurance",
    workCenter: "WC-QC-01 · High-Voltage Dielectric Gate",
    shift: "Shift 3 (23:00 – 07:00 WIB)",
    initials: "BS",
    avatarBg: "bg-cyan-100 text-cyan-900 dark:bg-cyan-950 dark:text-cyan-200",
    status: "present",
    statusText: "Shift 3 Night Active",
    skills: ["Night Lot Sampling", "Dielectric Safety Gate", "Line Handover Audit"],
    certifications: ["IEC 60335 Safety Gate", "ISO 9001 Internal Auditor"],
    location: "Central QC Testing Lab",
    tenure: "4.0 yrs",
  },
];

interface StaffState {
  staff: StaffMember[];
  addStaff: (input: NewStaffInput) => StaffMember;
  updateStatus: (id: string, status: FloorStatus) => void;
  updateProfile: (id: string, updates: StaffProfileUpdate) => void;
  syncCurrentUser: (name: string, role?: string) => void;
  resetStaff: () => void;
}

const STORAGE_KEY = "mfg_staff_directory_v6";

const loadInitialStaff = (): StaffMember[] => {
  try {
    // Purge older legacy cache keys
    localStorage.removeItem("mfg_staff_directory");
    localStorage.removeItem("mfg_staff_directory_v1");
    localStorage.removeItem("mfg_staff_directory_v2");
    localStorage.removeItem("mfg_staff_directory_v3");
    localStorage.removeItem("mfg_staff_directory_v4");
    localStorage.removeItem("mfg_staff_directory_v5");

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed: StaffMember[] = JSON.parse(saved);
      const rawText = JSON.stringify(parsed).toLowerCase();
      if (
        rawText.includes("bike") ||
        rawText.includes("wheel") ||
        rawText.includes("showroom") ||
        rawText.includes("southeast works")
      ) {
        localStorage.removeItem(STORAGE_KEY);
        return DEFAULT_STAFF;
      }
      return parsed;
    }
  } catch {
    // fallback
  }
  return DEFAULT_STAFF;
};

export const useStaffStore = create<StaffState>((set) => ({
  staff: loadInitialStaff(),
  syncCurrentUser: (name, role) => {
    if (!name) return;
    set((state) => {
      const initials = name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
      const updated = state.staff.map((m) => {
        if (m.id === "st-1" && !m.profileCustomized) {
          return {
            ...m,
            name,
            role: role ? `${role} Lead` : m.role,
            initials: initials || "AD",
            badge: "You" as const,
          };
        }
        return m;
      });
      persistStaff(updated);
      return { staff: updated };
    });
  },
  addStaff: (input) => {
    const cleanName = input.name.trim();
    let createdMember: StaffMember | null = null;
    set((state) => {
      const newMember: StaffMember = {
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        employeeId: input.employeeId.trim(),
        name: cleanName,
        role: input.role.trim(),
        department: input.department,
        workCenter: input.workCenter.trim(),
        shift: input.shift.trim(),
        initials: computeInitials(cleanName),
        avatarBg: AVATAR_BG_PALETTE[state.staff.length % AVATAR_BG_PALETTE.length],
        status: "off_shift",
        statusText: "Off Shift",
        skills: input.skills,
        certifications: input.certifications,
        location: input.location.trim(),
        tenure: input.tenure.trim(),
        badge: input.badge,
        profileCustomized: true,
      };
      createdMember = newMember;
      const updated = [...state.staff, newMember];
      persistStaff(updated);
      return { staff: updated };
    });
    return createdMember!;
  },
  updateStatus: (id, status) => {
    const now = new Date();
    set((state) => {
      const updated = state.staff.map((member) => {
        if (member.id === id) {
          const shiftWindow = parseShiftWindow(member.shift);
          const phaseKey = shiftWindow ? getShiftPhase(shiftWindow, now).phaseKey : undefined;

          let statusText = "Present";
          let manualOverride: StaffManualOverride | undefined;

          if (status === "present") {
            const timeStr = now.toLocaleTimeString("en-US", {
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
            });
            statusText = `In since ${timeStr}`;
            manualOverride = phaseKey ? { status, phaseKey } : undefined;
          } else if (status === "remote") {
            statusText = "Remote / Field Duty";
            manualOverride = phaseKey ? { status, phaseKey } : undefined;
          } else if (status === "leave") {
            statusText = "On leave";
            manualOverride = undefined;
          } else if (status === "off_shift") {
            statusText = "Off Shift (Manual)";
            manualOverride = phaseKey ? { status, phaseKey } : undefined;
          }

          return { ...member, status, statusText, manualOverride };
        }
        return member;
      });
      persistStaff(updated);
      return { staff: updated };
    });
  },
  updateProfile: (id, updates) => {
    set((state) => {
      const updated = state.staff.map((member) => {
        if (member.id !== id) return member;
        const nextName = updates.name !== undefined ? updates.name.trim() || member.name : member.name;
        const nextShift = updates.shift !== undefined ? updates.shift.trim() || member.shift : member.shift;
        const shiftChanged = nextShift !== member.shift;

        return {
          ...member,
          ...updates,
          name: nextName,
          employeeId:
            updates.employeeId !== undefined
              ? updates.employeeId.trim() || member.employeeId
              : member.employeeId,
          role: updates.role !== undefined ? updates.role.trim() || member.role : member.role,
          workCenter:
            updates.workCenter !== undefined
              ? updates.workCenter.trim() || member.workCenter
              : member.workCenter,
          shift: nextShift,
          location:
            updates.location !== undefined
              ? updates.location.trim() || member.location
              : member.location,
          tenure: updates.tenure !== undefined ? updates.tenure.trim() || member.tenure : member.tenure,
          initials: computeInitials(nextName, member.initials),
          manualOverride: shiftChanged ? undefined : member.manualOverride,
          profileCustomized: true,
        };
      });
      persistStaff(updated);
      return { staff: updated };
    });
  },
  resetStaff: () => {
    try {
      localStorage.removeItem("mfg_staff_directory_v2");
      localStorage.removeItem("mfg_staff_directory_v3");
      localStorage.removeItem("mfg_staff_directory_v4");
      localStorage.removeItem("mfg_staff_directory_v5");
      persistStaff(DEFAULT_STAFF);
    } catch {
      // ignore
    }
    set({ staff: DEFAULT_STAFF });
  },
}));
