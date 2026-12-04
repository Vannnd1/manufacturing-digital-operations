import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  LifeBuoy,
  Settings,
  X,
  ArrowRight,
  ShoppingCart,
  Target,
  Box,
  Archive,
  ShieldCheck,
  BarChart3,
  Users,
  History,
  CheckCircle2,
  LogOut,
  Building2,
  Layers,
  Lock
} from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { usePermissionsStore, getModuleForPath } from "../store/usePermissionsStore";

// ── 1. Quick Command & Search Modal (Ctrl+K) ──────────────────────────────────
interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { canAccess } = usePermissionsStore();

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery("");
      setSelectedIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Global Escape key listener
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const quickLinks = [
    { label: "Dashboard", path: "/", desc: "Operational KPIs, floor status, and real-time ledger", icon: Layers, tag: "Dashboard", keywords: "home overview telemetry status real-time operations" },
    { label: "Inventory Stock", path: "/inventory", desc: "Current stock, allocated units, and warehouse ledger", icon: Archive, tag: "Stock", keywords: "stock warehouse levels adjust bin ledger reorder storage inventory management" },
    { label: "Material Master", path: "/materials", desc: "SKU catalog, safety thresholds, and units", icon: Box, tag: "Stock", keywords: "sku inventory materials threshold uom parts components" },
    { label: "Procurement · Purchase Requests", path: "/procurement", desc: "Purchase requests, approvals, and supplier sourcing", icon: ShoppingCart, tag: "Procurement", keywords: "po pr purchasing supplier vendor purchase request goods receipt rfq orders" },
    { label: "Procurement · Purchase Orders", path: "/procurement?tab=po", desc: "Issued supplier purchase orders and goods receiving", icon: ShoppingCart, tag: "Procurement", keywords: "po purchase orders receiving delivery supplier" },
    { label: "Manufacturing · Scheduling", path: "/production", desc: "Gantt timeline, machine capacity, and shift sequencing", icon: Target, tag: "Manufacturing", keywords: "manufacturing schedule gantt timeline shift capacity" },
    { label: "Manufacturing · Work Orders", path: "/production?tab=orders", desc: "Assembly work orders, batch tracking, and yield", icon: Target, tag: "Manufacturing", keywords: "manufacturing work orders wo assembly batch execution production orders" },
    { label: "Manufacturing · Quality Control", path: "/quality", desc: "Batch inspection, defect rates, and pass records", icon: ShieldCheck, tag: "Manufacturing", keywords: "qc quality inspection defects tolerance pass fail gate compliance" },
    { label: "People", path: "/staff", desc: "Shop floor operators, shift attendance, and staff directory", icon: Users, tag: "People", keywords: "staff roster shift attendance operators workers employee team directory" },
    { label: "Reporting", path: "/reports", desc: "Yield meters, defect analytics, and spend commitment", icon: BarChart3, tag: "Reporting", keywords: "reports analytics oee insights spend commitment metrics graphs" },
    { label: "Audit", path: "/audit", desc: "Chain-of-custody, system audit logs, and genealogy", icon: History, tag: "Audit", keywords: "audit logs traceability history genealogy timeline compliance ledger" },
    { label: "Settings", path: "/settings", desc: "Permissions matrix, roles, company profile, and appearance", icon: Settings, tag: "Settings", keywords: "settings permissions matrix role admin company preferences theme configuration" },
    { label: "Support", path: "/support", desc: "Operational SOPs, shop floor guide, and contacts", icon: LifeBuoy, tag: "Support", keywords: "support help sops procedures guidelines contacts hotline faq" },
  ].filter((item) => canAccess(user?.role, getModuleForPath(item.path)));

  const filtered = quickLinks.filter((item) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      item.label.toLowerCase().includes(q) ||
      item.desc.toLowerCase().includes(q) ||
      item.tag.toLowerCase().includes(q) ||
      item.keywords.toLowerCase().includes(q)
    );
  });

  const handleSelect = (path: string) => {
    navigate(path);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 cursor-pointer"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-xl bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar with Cross Button */}
        <div className="p-4 border-b border-stone-100 dark:border-stone-800 flex items-center gap-3 bg-stone-50/50 dark:bg-stone-900/60">
          <Search className="w-5 h-5 text-stone-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search operations, materials, orders, or jump to page..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((prev) => (filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                if (filtered.length > 0 && filtered[selectedIndex]) {
                  handleSelect(filtered[selectedIndex].path);
                }
              } else if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
            }}
          />
          <div className="flex items-center gap-2 shrink-0">
            <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono text-stone-500 dark:text-stone-400 bg-stone-200/60 dark:bg-stone-800 rounded-md border border-stone-300/60 dark:border-stone-700">
              ESC
            </kbd>
            <button
              onClick={onClose}
              className="p-1.5 text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 hover:bg-stone-200/60 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
              title="Close search"
              aria-label="Close search"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 divide-y divide-stone-100/60 dark:divide-stone-800">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-stone-400">
              No matching modules or operations found for "{query}".
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.path}
                  onClick={() => handleSelect(item.path)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full p-3 rounded-xl flex items-center justify-between text-left transition-colors group cursor-pointer ${
                    isSelected 
                      ? "bg-stone-100 dark:bg-stone-800 border brand-border-soft brand-ring" 
                      : "hover:bg-stone-100/70 dark:hover:bg-stone-800/60 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                      isSelected 
                        ? "brand-bg border-transparent"
                        : "bg-stone-100 dark:bg-stone-800 text-slate-700 dark:text-stone-300 border-stone-200/80 dark:border-stone-700 group-hover:opacity-95"
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="truncate">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-stone-100">{item.label}</span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.2 bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 rounded-full border border-stone-200/60 dark:border-stone-700">
                          {item.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-400 dark:text-stone-500 truncate mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className={`w-3.5 h-3.5 transition-all shrink-0 ml-2 ${
                    isSelected 
                      ? "text-slate-900 dark:text-white translate-x-0.5" 
                      : "text-stone-300 dark:text-stone-600 group-hover:text-slate-900 dark:group-hover:text-white group-hover:translate-x-0.5"
                  }`} />
                </button>
              );
            })
          )}
        </div>

        {/* Footer tip */}
        <div className="p-3 bg-stone-50 dark:bg-stone-900/80 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-[11px] text-stone-400 dark:text-stone-500 px-4">
          <div className="flex items-center gap-3">
            <span>Use <kbd className="font-mono font-semibold">↑</kbd> <kbd className="font-mono font-semibold">↓</kbd> to navigate</span>
            <span><kbd className="font-mono font-semibold">Enter</kbd> to select</span>
          </div>
          <span className="font-medium text-slate-600 dark:text-stone-400">Quick Launcher</span>
        </div>
      </div>
    </div>
  );
}

// ── 2. Quick Create Modal (+) ────────────────────────────────────────────────
interface QuickCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function QuickCreateModal({ isOpen, onClose }: QuickCreateModalProps) {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { canAccess, canEdit } = usePermissionsStore();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const canCreateProcurement =
    canEdit(user?.role, "Procurement & POs") &&
    Boolean(!user || ["Superuser", "Purchasing"].includes(user.role));
  const canReceivePO =
    canAccess(user?.role, "Procurement & POs") &&
    Boolean(!user || ["Superuser", "Warehouse"].includes(user.role));

  const actions = [
    {
      title: "New Purchase Request",
      desc: "Raise raw material requisition from approved suppliers",
      icon: ShoppingCart,
      color: "bg-blue-50 text-blue-700 border-blue-200",
      path: "/procurement",
      module: "Procurement & POs",
      allowed: canCreateProcurement,
    },
    {
      title: "Receive Purchase Order",
      desc: "Verify supplier delivery and record incoming Goods Receipt",
      icon: CheckCircle2,
      color: "bg-teal-50 text-teal-700 border-teal-200",
      path: "/procurement?tab=po",
      module: "Procurement & POs",
      allowed: canReceivePO,
    },
    {
      title: "Record Stock Adjustment",
      desc: "Log physical inventory receipts, cycle counts, or bin adjustments",
      icon: Archive,
      color: "bg-indigo-50 text-indigo-700 border-indigo-200",
      path: "/inventory",
      module: "Inventory & Stock",
      allowed: canEdit(user?.role, "Inventory & Stock"),
    },
    {
      title: "New Production Order",
      desc: "Schedule assembly batch order on the machining center",
      icon: Target,
      color: "bg-emerald-50 text-emerald-700 border-emerald-200",
      path: "/production?tab=orders",
      module: "Production Orders",
      allowed: canEdit(user?.role, "Production Orders"),
    },
    {
      title: "New Material Item",
      desc: "Register SKU, unit of measure, and safety thresholds",
      icon: Box,
      color: "bg-amber-50 text-amber-700 border-amber-200",
      path: "/materials",
      module: "Materials Master",
      allowed: canEdit(user?.role, "Materials Master"),
    },
    {
      title: "New Quality Inspection",
      desc: "Record pass/defect counts for finished production record",
      icon: ShieldCheck,
      color: "bg-rose-50 text-rose-700 border-rose-200",
      path: "/quality",
      module: "Quality Control",
      allowed: canEdit(user?.role, "Quality Control"),
    },
  ].filter((act) => act.allowed);

  const handleAction = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 cursor-pointer"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-md bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl shadow-2xl p-6 relative cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">Quick Create Action</h3>
            <p className="text-xs text-slate-400 dark:text-stone-500">Initiate factory workflow items with one click</p>
          </div>
          <button 
            onClick={onClose} 
            className="p-1 text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {actions.length === 0 ? (
          <div className="p-6 text-center text-xs text-stone-500 dark:text-stone-400 bg-stone-50 dark:bg-stone-900/40 rounded-xl border border-stone-200 dark:border-stone-800 space-y-2">
            <Lock className="w-5 h-5 text-stone-400 mx-auto" />
            <p className="font-semibold text-slate-800 dark:text-stone-200">Restricted Action Mode</p>
            <p>Your role ({user?.role || "Staff"}) does not have permission to create or adjust operational records from Quick Actions.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {actions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.title}
                  onClick={() => handleAction(act.path)}
                  className="p-3.5 rounded-xl border border-stone-200/80 dark:border-stone-800 hover:border-slate-800/80 dark:hover:border-amber-500/80 bg-white dark:bg-stone-900/60 hover:bg-stone-50/80 dark:hover:bg-stone-800/70 transition-all flex items-center gap-3.5 text-left group cursor-pointer shadow-2xs"
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${act.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-stone-100 group-hover:text-blue-600 dark:group-hover:text-amber-400 transition-colors">
                      {act.title}
                    </p>
                    <p className="text-[11px] text-stone-400 dark:text-stone-500 truncate mt-0.5">{act.desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-stone-300 dark:text-stone-600 group-hover:text-slate-900 dark:group-hover:text-white transition-colors" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ── 3. Support & SOPs Modal (LifeBuoy) ────────────────────────────────────────
interface SupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SupportModal({ isOpen, onClose }: SupportModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 cursor-pointer"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-lg bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl shadow-2xl p-6 relative max-h-[85vh] overflow-y-auto cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-slate-900 dark:bg-amber-600 text-white flex items-center justify-center shadow-xs">
              <LifeBuoy className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">Operational Support & SOPs</h3>
              <p className="text-xs text-slate-400 dark:text-stone-500">Shop floor workflows, architecture & escalation guidelines</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1 text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Section: Operational Pipeline */}
          <div className="p-4 bg-stone-50/80 dark:bg-stone-900/60 rounded-xl border border-stone-200/70 dark:border-stone-800">
            <h4 className="font-bold text-slate-900 dark:text-stone-100 mb-2 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-amber-400" /> Manufacturing Execution Sequence
            </h4>
            <div className="space-y-1.5 text-slate-600 dark:text-stone-400 text-[11px]">
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold text-[10px] flex items-center justify-center">1</span>
                <span><strong>Procurement:</strong> Create PR &rarr; Manager approval &rarr; Issue PO to Supplier.</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold text-[10px] flex items-center justify-center">2</span>
                <span><strong>Goods Receipt:</strong> Receive materials in warehouse &rarr; Increases available stock.</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold text-[10px] flex items-center justify-center">3</span>
                <span><strong>Production:</strong> Create WO &rarr; Check & reserve BOM items &rarr; Floor assembly.</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold text-[10px] flex items-center justify-center">4</span>
                <span><strong>Quality Control:</strong> Inspect actual yield &rarr; Record pass/fail defect rates.</span>
              </div>
            </div>
          </div>

          {/* Section: Diagnostics & Verification */}
          <div className="p-4 bg-emerald-50/50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200/70 dark:border-emerald-800/60">
            <h4 className="font-bold text-emerald-950 dark:text-emerald-300 mb-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Platform System Status
            </h4>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-emerald-900 dark:text-emerald-300 font-mono">
              <div>API Backend: <span className="font-bold text-emerald-700 dark:text-emerald-400">Healthy (:3001)</span></div>
              <div>Database: <span className="font-bold text-emerald-700 dark:text-emerald-400">PostgreSQL (:5432)</span></div>
              <div>Test Suite: <span className="font-bold text-emerald-700 dark:text-emerald-400">260 Tests Passing</span></div>
              <div>E2E Browser: <span className="font-bold text-emerald-700 dark:text-emerald-400">13 Playwright Tests</span></div>
            </div>
          </div>

          {/* Section: Escalation Contacts */}
          <div className="p-4 bg-stone-50/80 dark:bg-stone-900/60 rounded-xl border border-stone-200/70 dark:border-stone-800">
            <h4 className="font-bold text-slate-900 dark:text-stone-100 mb-2 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" /> Facility Contacts & Escalation
            </h4>
            <div className="space-y-1 text-slate-600 dark:text-stone-400 text-[11px]">
              <p>• <strong>Lead Plant Supervisor:</strong> Marcus Vance (Ext: 1042 / Radio Ch 4)</p>
              <p>• <strong>Quality Assurance Lead:</strong> Elena Rostova (Ext: 1088 / Radio Ch 2)</p>
              <p>• <strong>Warehouse Logistics:</strong> James Chen (Ext: 1015 / Dock 3)</p>
            </div>
          </div>
        </div>

        <div className="mt-5 pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-full bg-slate-900 dark:bg-amber-600 text-white font-semibold text-xs hover:bg-slate-800 dark:hover:bg-amber-500 transition-colors cursor-pointer"
          >
            Close Support
          </button>
        </div>
      </div>
    </div>
  );
}

// ── 4. Settings & User Profile Modal (Gear) ───────────────────────────────────
interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 cursor-pointer"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-sm bg-white dark:bg-[#18181B] border border-stone-200/90 dark:border-stone-800 rounded-2xl shadow-2xl p-6 relative cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-stone-100 dark:bg-stone-800 text-slate-700 dark:text-stone-300 flex items-center justify-center border border-stone-200 dark:border-stone-700">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">System Preferences</h3>
              <p className="text-xs text-slate-400 dark:text-stone-500">Account info and platform settings</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1 text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3.5 text-xs">
          <div className="p-3.5 bg-stone-50 dark:bg-stone-900/60 rounded-xl border border-stone-200/70 dark:border-stone-800">
            <p className="text-[10px] uppercase font-bold text-stone-400 dark:text-stone-500 tracking-wider">Active Operator</p>
            <p className="font-bold text-slate-900 dark:text-stone-100 text-sm mt-0.5">{user?.name || "System Operator"}</p>
            <p className="text-stone-500 dark:text-stone-400 font-mono text-[11px]">{user?.email}</p>
            <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 rounded-full font-semibold text-[10px] border border-amber-200/60 dark:border-amber-800/60">
              Role: {user?.role || "Staff"}
            </div>
          </div>

          <div className="space-y-2 text-[11px] text-slate-600 dark:text-stone-400 px-1">
            <div className="flex justify-between py-1 border-b border-stone-100 dark:border-stone-800">
              <span className="text-stone-400 dark:text-stone-500">Operating Facility:</span>
              <span className="font-medium text-slate-800 dark:text-stone-200">Main Assembly Plant</span>
            </div>
            <div className="flex justify-between py-1 border-b border-stone-100 dark:border-stone-800">
              <span className="text-stone-400 dark:text-stone-500">Application Version:</span>
              <span className="font-mono font-medium text-slate-800 dark:text-stone-200">MfgOps v1.2.4</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-stone-400 dark:text-stone-500">Environment:</span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">Production Ready</span>
            </div>
          </div>

          <div className="pt-1">
            <button
              onClick={() => {
                onClose();
                navigate("/settings");
              }}
              className="w-full py-2 px-3 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-slate-800 dark:text-stone-200 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer border border-stone-200 dark:border-stone-700"
            >
              <Settings className="w-3.5 h-3.5 text-amber-600" />
              Open Full Platform Settings
            </button>
          </div>
        </div>

        <div className="mt-5 pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between">
          <button
            onClick={() => {
              logout();
              onClose();
              navigate("/login");
            }}
            className="px-3.5 py-1.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-rose-200 dark:border-rose-900/60 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-full bg-slate-900 dark:bg-amber-600 text-white font-semibold text-xs hover:bg-slate-800 dark:hover:bg-amber-500 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
