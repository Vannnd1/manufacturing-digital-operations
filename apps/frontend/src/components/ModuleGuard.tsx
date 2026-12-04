import React from "react";
import { Link } from "react-router-dom";
import { ShieldAlert, ArrowLeft, Lock } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { usePermissionsStore, normalizeRoleKey } from "../store/usePermissionsStore";

interface ModuleGuardProps {
  moduleName: string;
  children: React.ReactNode;
}

const PASSIVE_VIEW_MODULES = new Set([
  "Dashboard",
  "Reporting & OEE",
  "Audit & Traceability",
  "System Settings",
]);

function getViewOnlyNotice(
  moduleName: string,
  roleLabel: string,
  roleKey: string
): { title: string; detail: string } | null {
  if (PASSIVE_VIEW_MODULES.has(moduleName)) {
    return null;
  }

  if (moduleName === "Procurement & POs" && roleKey === "warehouse") {
    return {
      title: "Receiving Access:",
      detail: `Your role (${roleLabel}) can review requisitions and record Goods Receipts for issued POs, while PR/PO creation and approvals are restricted.`,
    };
  }

  switch (moduleName) {
    case "Procurement & POs":
      return {
        title: "Read-Only Access:",
        detail: `Your role (${roleLabel}) can review procurement records, while requisitioning, approvals, and PO actions are restricted.`,
      };
    case "Inventory & Stock":
      return {
        title: "Read-Only Access:",
        detail: `Your role (${roleLabel}) can monitor stock levels and warehouse movements, while manual stock adjustments are restricted.`,
      };
    case "Materials Master":
      return {
        title: "Read-Only Access:",
        detail: `Your role (${roleLabel}) can view material SKUs and safety thresholds, while catalog edits are restricted.`,
      };
    case "Production Orders":
      return {
        title: "Read-Only Access:",
        detail: `Your role (${roleLabel}) can monitor schedules and work orders, while creating orders, reserving materials, and recording output are restricted.`,
      };
    case "Quality Control":
      return {
        title: "Read-Only Access:",
        detail: `Your role (${roleLabel}) can review inspection queues and defect history, while pass/fail lot sign-offs are restricted.`,
      };
    case "Staff & Shifts":
      return {
        title: "Read-Only Access:",
        detail: `Your role (${roleLabel}) can view the workforce directory and shift roster, while roster updates are restricted.`,
      };
    default:
      return {
        title: "Read-Only Access:",
        detail: `Your role (${roleLabel}) can review operational records in ${moduleName}, while create and edit actions are restricted.`,
      };
  }
}

export function ModuleGuard({ moduleName, children }: ModuleGuardProps) {
  const { user } = useAuthStore();
  const { canAccess, getPermission } = usePermissionsStore();
  const hasAccess = canAccess(user?.role, moduleName);
  const permission = getPermission(user?.role, moduleName);
  const roleLabel = user?.role || "Staff";
  const roleKey = normalizeRoleKey(user?.role);

  if (!hasAccess) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-[#18181B] border border-amber-200 dark:border-amber-900/60 rounded-2xl p-8 text-center shadow-lg space-y-5 animate-in fade-in duration-200">
          <div className="w-14 h-14 bg-amber-50 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 rounded-full flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/80">
              <Lock className="w-3 h-3" />
              <span>Access Status: Restricted</span>
            </div>

            <h2 className="text-lg font-bold text-slate-900 dark:text-stone-100">
              Module Access Restricted
            </h2>

            <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              Your role (<strong className="text-slate-800 dark:text-stone-200">{roleLabel}</strong>) does not have permission to access <strong className="text-slate-800 dark:text-stone-200">{moduleName}</strong> under the system Permissions Matrix.
            </p>
          </div>

          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full brand-btn font-semibold text-xs transition-colors shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Dashboard</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const viewNotice = permission === "view" ? getViewOnlyNotice(moduleName, roleLabel, roleKey) : null;

  return (
    <>
      {viewNotice && (
        <div className="mb-4 px-4 py-2 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 rounded-xl flex items-center justify-between text-xs text-blue-800 dark:text-blue-300">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>
              <strong>{viewNotice.title}</strong> {viewNotice.detail}
            </span>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
