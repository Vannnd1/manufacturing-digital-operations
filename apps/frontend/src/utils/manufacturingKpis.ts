export const DEFAULT_PRODUCTION_YIELD_TARGET = 95;
export const DEFAULT_QUALITY_FPY_TARGET = 98;
export const DEFAULT_QUALITY_FPY_WARNING = 95;

export const KPI_COLORS = {
  success: "#059669",
  warning: "#d97706",
  critical: "#dc2626",
  neutral: "#94a3b8",
} as const;

export type KpiTargetStatus = "Below Target" | "On Target" | "Above Target" | "No Data";
export type KpiBadgeVariant = "success" | "warning" | "error" | "default";

export interface ProductionKpiInput {
  total_actual_quantity?: number | string | null;
  total_planned_quantity?: number | string | null;
}

export interface QualityKpiInput {
  total_inspected_quantity?: number | string | null;
  total_passed_quantity?: number | string | null;
  total_failed_quantity?: number | string | null;
  first_pass_passed_quantity?: number | string | null;
  total_defects_recorded?: number | string | null;
}

export interface ReportingPeriodInput {
  range?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

export interface ProductionFloorYieldResult {
  actualUnits: number;
  plannedUnits: number;
  rawPercent: number;
  displayPercent: number;
  displayText: string;
  gaugeValue: number;
  targetPercent: number;
  status: KpiTargetStatus;
  badgeVariant: KpiBadgeVariant;
  gaugeColor: string;
  hasData: boolean;
}

export interface QualityFpyResult {
  inspectedUnits: number;
  firstPassUnits: number;
  failedUnits: number | null;
  recordedDefects: number | null;
  rawPercent: number;
  displayPercent: number;
  displayText: string;
  gaugeValue: number;
  targetPercent: number;
  warningThresholdPercent: number;
  status: KpiTargetStatus;
  badgeVariant: KpiBadgeVariant;
  gaugeColor: string;
  hasData: boolean;
  isFirstPassEstimated: boolean;
  limitationNote: string | null;
}

export interface ReportingPeriodDisplay {
  label: string;
  windowText: string;
}

function toOptionalNonNegativeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, num);
}

function toNonNegativeNumber(value: unknown): number {
  return toOptionalNonNegativeNumber(value) ?? 0;
}

function formatPercentValue(
  rawPercent: number,
  target: number
): { displayPercent: number; displayText: string } {
  let displayPercent = Math.round(rawPercent * 10) / 10;
  // Prevent rounding (e.g. 94.96 -> 95.0) from falsely appearing on/above target when raw < target.
  if (rawPercent < target && displayPercent >= target) {
    displayPercent = Math.floor(rawPercent * 10) / 10;
  }
  const displayText = Number.isInteger(displayPercent)
    ? `${displayPercent}%`
    : `${displayPercent.toFixed(1)}%`;
  return { displayPercent, displayText };
}

export function formatMetricNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return Number.isInteger(val)
    ? val.toLocaleString("en-US")
    : val.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/**
 * Compute Production Floor Yield from actual vs planned production quantities.
 * Uses a strict 2-tier color policy: red below target, green at or above target.
 */
export function computeProductionFloorYield(
  production?: ProductionKpiInput | null,
  targetPercent: number = DEFAULT_PRODUCTION_YIELD_TARGET
): ProductionFloorYieldResult {
  const actualUnits = toNonNegativeNumber(production?.total_actual_quantity);
  const plannedUnits = toNonNegativeNumber(production?.total_planned_quantity);
  const hasData = plannedUnits > 0;
  const rawPercent = hasData ? (actualUnits / plannedUnits) * 100 : 0;
  const { displayPercent, displayText } = formatPercentValue(rawPercent, targetPercent);
  const gaugeValue = Math.max(0, Math.min(100, rawPercent));

  let status: KpiTargetStatus = "No Data";
  let badgeVariant: KpiBadgeVariant = "default";
  let gaugeColor: string = KPI_COLORS.neutral;

  if (hasData) {
    if (rawPercent < targetPercent) {
      status = "Below Target";
      badgeVariant = "error";
      gaugeColor = KPI_COLORS.critical;
    } else if (displayPercent === targetPercent) {
      status = "On Target";
      badgeVariant = "success";
      gaugeColor = KPI_COLORS.success;
    } else {
      status = "Above Target";
      badgeVariant = "success";
      gaugeColor = KPI_COLORS.success;
    }
  }

  return {
    actualUnits,
    plannedUnits,
    rawPercent,
    displayPercent,
    displayText,
    gaugeValue,
    targetPercent,
    status,
    badgeVariant,
    gaugeColor,
    hasData,
  };
}

/**
 * Compute Quality First-Pass Yield (FPY) from units passing first inspection divided by total inspected units.
 * Never equates recorded defect counts with failed unit counts.
 * Uses a 3-tier color policy: red (< warning), amber/yellow (warning to < target), green (>= target).
 */
export function computeQualityFirstPassYield(
  quality?: QualityKpiInput | null,
  targetPercent: number = DEFAULT_QUALITY_FPY_TARGET,
  warningThresholdPercent: number = DEFAULT_QUALITY_FPY_WARNING
): QualityFpyResult {
  const passedTotal = toOptionalNonNegativeNumber(quality?.total_passed_quantity);
  const failedUnits = toOptionalNonNegativeNumber(quality?.total_failed_quantity);
  const explicitInspected = toOptionalNonNegativeNumber(quality?.total_inspected_quantity);
  const inspectedUnits =
    explicitInspected !== null
      ? explicitInspected
      : (passedTotal ?? 0) + (failedUnits ?? 0);

  const explicitFirstPass = toOptionalNonNegativeNumber(quality?.first_pass_passed_quantity);
  const hasExplicitFirstPass = explicitFirstPass !== null;

  let firstPassUnits = 0;
  if (hasExplicitFirstPass) {
    firstPassUnits = Math.min(inspectedUnits, explicitFirstPass);
  } else if (passedTotal !== null) {
    firstPassUnits = Math.min(inspectedUnits, passedTotal);
  } else if (failedUnits !== null && inspectedUnits > 0) {
    firstPassUnits = Math.max(0, inspectedUnits - failedUnits);
  }

  const recordedDefects = toOptionalNonNegativeNumber(quality?.total_defects_recorded);
  const hasData = inspectedUnits > 0;
  const isFirstPassEstimated = hasData && !hasExplicitFirstPass;
  const limitationNote = isFirstPassEstimated
    ? "Using total passed units (first-pass vs. rework split not tracked)"
    : null;

  const rawPercent = hasData ? (firstPassUnits / inspectedUnits) * 100 : 0;
  const { displayPercent, displayText } = formatPercentValue(rawPercent, targetPercent);
  const gaugeValue = Math.max(0, Math.min(100, rawPercent));

  let status: KpiTargetStatus = "No Data";
  let badgeVariant: KpiBadgeVariant = "default";
  let gaugeColor: string = KPI_COLORS.neutral;

  if (hasData) {
    if (rawPercent >= targetPercent) {
      status = displayPercent === targetPercent ? "On Target" : "Above Target";
      badgeVariant = "success";
      gaugeColor = KPI_COLORS.success;
    } else if (rawPercent >= warningThresholdPercent) {
      status = "Below Target";
      badgeVariant = "warning";
      gaugeColor = KPI_COLORS.warning;
    } else {
      status = "Below Target";
      badgeVariant = "error";
      gaugeColor = KPI_COLORS.critical;
    }
  }

  return {
    inspectedUnits,
    firstPassUnits,
    failedUnits,
    recordedDefects,
    rawPercent,
    displayPercent,
    displayText,
    gaugeValue,
    targetPercent,
    warningThresholdPercent,
    status,
    badgeVariant,
    gaugeColor,
    hasData,
    isFirstPassEstimated,
    limitationNote,
  };
}

/**
 * Derive an informative reporting period title and date window from report metadata.
 */
export function formatReportingPeriod(period?: ReportingPeriodInput | null): ReportingPeriodDisplay {
  const start = period?.start_date || null;
  const end = period?.end_date || null;
  const range = period?.range || null;

  let label = "Production Performance";
  if (start && end && start === end) {
    label = "Daily Production Performance";
  } else if (range === "7d") {
    label = "7-Day Production Performance";
  } else if (range === "30d") {
    label = "30-Day Production Performance";
  } else if (range === "all") {
    label = "All-Time Production Performance";
  } else if (range === "custom") {
    label = "Custom Period Performance";
  }

  let windowText = "All recorded history";
  if (start && end) {
    windowText = start === end ? start : `${start} – ${end}`;
  } else if (start) {
    windowText = `From ${start}`;
  } else if (end) {
    windowText = `Through ${end}`;
  }

  return { label, windowText };
}
