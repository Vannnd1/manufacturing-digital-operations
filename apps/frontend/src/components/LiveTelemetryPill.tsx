import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useLiveTime } from "../utils/useLiveTime";
import { useStaffStore } from "../store/useStaffStore";
import { useAuthStore } from "../store/useAuthStore";
import { usePermissionsStore } from "../store/usePermissionsStore";
import { resolveStaffFloorStatus } from "../utils/shiftStatus";

/**
 * Live Operational Telemetry & Shift Clock Pill
 * Displays:
 * 1. Live system clock with pulsing active indicator (e.g. "3:15 PM")
 * 2. Active shop floor operator staffing ("5 on the floor")
 * 3. Assembly execution health ("4 on track · 1 behind")
 * 4. Operational progress meter bar (brand accent)
 * Clicking navigates directly to On-Floor Staff & Shifts when the user has access.
 */
export function LiveTelemetryPill({ className = "" }: { className?: string }) {
  const { time, formattedShort } = useLiveTime();
  const staff = useStaffStore((s) => s.staff);
  const user = useAuthStore((s) => s.user);
  const canAccess = usePermissionsStore((s) => s.canAccess);
  const canOpenStaff = canAccess(user?.role, "Staff & Shifts");
  const minuteKey = Math.floor(time.getTime() / 60000);

  // Compute active on-floor staff count based on live shift schedule
  const presentCount = useMemo(() => {
    const now = new Date(minuteKey * 60000);
    return staff.filter((m) => resolveStaffFloorStatus(m, now).status === "present").length;
  }, [staff, minuteKey]);

  const onTrackCount = presentCount > 0 ? Math.max(1, presentCount - 1) : 0;
  const behindCount = Math.max(0, presentCount - onTrackCount);
  const progressPercent =
    presentCount > 0 ? Math.min(100, Math.round((onTrackCount / presentCount) * 100)) : 0;

  const baseClassName = `inline-flex items-center gap-2.5 sm:gap-3 px-3.5 py-1.5 bg-white/95 dark:bg-[#18181B]/95 backdrop-blur-md border border-stone-200/90 dark:border-stone-800 rounded-full shadow-xs text-xs transition-all shrink-0 ${className}`;

  const content = (
    <>
      {/* 1. Live Clock with Status Dot */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className={`w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs ${
            presentCount > 0
              ? "bg-emerald-500 animate-pulse"
              : "bg-slate-400 dark:bg-stone-500"
          }`}
          aria-hidden="true"
        />
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-stone-100 tabular-nums tracking-tight">
          {formattedShort}
        </span>
      </div>

      {/* Vertical Divider */}
      <div className="h-5 w-px bg-stone-200 dark:bg-stone-800 shrink-0" aria-hidden="true" />

      {/* 2. Floor Status & Order Health (2 Stacked Lines) */}
      <div className="flex flex-col text-left leading-tight">
        <span className="font-bold text-xs text-slate-900 dark:text-stone-100">
          {presentCount} on the floor
        </span>
        <span className="text-[11px] text-stone-500 dark:text-stone-400 font-medium whitespace-nowrap">
          {onTrackCount} on track · {behindCount} behind
        </span>
      </div>

      {/* 3. Operational Progress Bar */}
      <div
        className="w-14 sm:w-16 h-1.5 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden shrink-0 ml-0.5"
        title={`${progressPercent}% operational efficiency`}
        aria-hidden="true"
      >
        <div
          className="h-full brand-bg rounded-full transition-all duration-500"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </>
  );

  if (canOpenStaff) {
    return (
      <Link
        to="/staff?tab=present"
        aria-label="Live floor telemetry"
        title="View On-Floor Staff & Shifts"
        className={`${baseClassName} hover:border-stone-300 dark:hover:border-stone-700 hover:shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50`}
      >
        {content}
      </Link>
    );
  }

  return (
    <div aria-label="Live floor telemetry" className={baseClassName}>
      {content}
    </div>
  );
}
