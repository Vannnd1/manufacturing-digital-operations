export type FloorStatus = "present" | "remote" | "leave" | "off_shift";

export interface StaffManualOverride {
  status: FloorStatus;
  phaseKey: string;
}

export interface ShiftWindow {
  startMinutes: number;
  endMinutes: number;
  startLabel: string;
  endLabel: string;
}

export interface ResolvedFloorStatus {
  status: FloorStatus;
  statusText: string;
  isShiftActive: boolean;
  phaseKey: string | null;
}

/**
 * Extract start and end HH:MM times from a shift description such as
 * "Shift 1 (07:00 – 15:30 WIB)" or "Shift 2 (15:30 – 23:00 WIB)".
 */
export function parseShiftWindow(shift: string): ShiftWindow | null {
  const match = shift.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (!match) return null;

  const startH = Number(match[1]);
  const startM = Number(match[2]);
  const endH = Number(match[3]);
  const endM = Number(match[4]);

  if (
    Number.isNaN(startH) ||
    Number.isNaN(startM) ||
    Number.isNaN(endH) ||
    Number.isNaN(endM) ||
    startH > 23 ||
    endH > 23 ||
    startM > 59 ||
    endM > 59
  ) {
    return null;
  }

  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    startMinutes: startH * 60 + startM,
    endMinutes: endH * 60 + endM,
    startLabel: `${pad(startH)}:${pad(startM)}`,
    endLabel: `${pad(endH)}:${pad(endM)}`,
  };
}

function formatDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getShiftPhase(window: ShiftWindow, now: Date) {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const dateKey = formatDateKey(now);

  if (window.startMinutes < window.endMinutes) {
    if (nowMinutes < window.startMinutes) {
      return { isActive: false, phase: "pre" as const, phaseKey: `${dateKey}:pre` };
    }
    if (nowMinutes < window.endMinutes) {
      return { isActive: true, phase: "active" as const, phaseKey: `${dateKey}:active` };
    }
    return { isActive: false, phase: "post" as const, phaseKey: `${dateKey}:post` };
  }

  // Overnight shift (e.g. 23:00 – 07:00)
  if (nowMinutes >= window.startMinutes) {
    return { isActive: true, phase: "active" as const, phaseKey: `${dateKey}:active` };
  }
  if (nowMinutes < window.endMinutes) {
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    return {
      isActive: true,
      phase: "active" as const,
      phaseKey: `${formatDateKey(yesterday)}:active`,
    };
  }
  return { isActive: false, phase: "off" as const, phaseKey: `${dateKey}:off` };
}

/**
 * Derive a staff member's real-time floor status from their shift schedule,
 * current local clock, and any supervisor override for the current shift phase.
 */
export function resolveStaffFloorStatus(
  member: {
    shift: string;
    status: FloorStatus;
    statusText: string;
    manualOverride?: StaffManualOverride;
  },
  now: Date = new Date()
): ResolvedFloorStatus {
  const window = parseShiftWindow(member.shift);
  if (!window) {
    return {
      status: member.status,
      statusText: member.statusText,
      isShiftActive: member.status === "present",
      phaseKey: null,
    };
  }

  const { isActive, phase, phaseKey } = getShiftPhase(window, now);

  if (member.manualOverride && member.manualOverride.phaseKey === phaseKey) {
    return {
      status: member.manualOverride.status,
      statusText: member.statusText,
      isShiftActive: isActive,
      phaseKey,
    };
  }

  // Leave applies across the day until changed back or reset.
  if (member.status === "leave") {
    return {
      status: "leave",
      statusText: member.statusText,
      isShiftActive: isActive,
      phaseKey,
    };
  }

  if (!isActive) {
    let statusText: string;
    if (phase === "pre") {
      statusText = `Starts at ${window.startLabel} WIB`;
    } else if (phase === "post") {
      statusText = `Shift ended at ${window.endLabel} WIB`;
    } else {
      statusText =
        now.getHours() < 12
          ? `Shift ended at ${window.endLabel} WIB`
          : `Starts at ${window.startLabel} WIB`;
    }
    return {
      status: "off_shift",
      statusText,
      isShiftActive: false,
      phaseKey,
    };
  }

  if (member.status === "remote") {
    return {
      status: "remote",
      statusText: member.statusText,
      isShiftActive: true,
      phaseKey,
    };
  }

  return {
    status: "present",
    statusText:
      member.status === "off_shift"
        ? `Active (${window.startLabel}–${window.endLabel} WIB)`
        : member.statusText,
    isShiftActive: true,
    phaseKey,
  };
}
