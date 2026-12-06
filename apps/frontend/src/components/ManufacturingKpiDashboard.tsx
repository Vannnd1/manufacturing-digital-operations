import { Badge, Card, GaugeMeter } from "./ui";
import {
  computeProductionFloorYield,
  computeQualityFirstPassYield,
  formatMetricNumber,
  formatReportingPeriod,
  type ProductionKpiInput,
  type QualityKpiInput,
  type ReportingPeriodInput,
} from "../utils/manufacturingKpis";

export interface ManufacturingKpiSummaryData {
  period?: ReportingPeriodInput | null;
  production?: ProductionKpiInput | null;
  quality?: QualityKpiInput | null;
}

interface ManufacturingKpiDashboardProps {
  summaryData: ManufacturingKpiSummaryData;
}

export function ManufacturingKpiDashboard({ summaryData }: ManufacturingKpiDashboardProps) {
  const periodInfo = formatReportingPeriod(summaryData?.period);
  const floorYield = computeProductionFloorYield(summaryData?.production);
  const qualityFpy = computeQualityFirstPassYield(summaryData?.quality);

  const fpyDefectText =
    qualityFpy.recordedDefects !== null
      ? `${formatMetricNumber(qualityFpy.recordedDefects)} ${
          qualityFpy.recordedDefects === 1 ? "defect" : "defects"
        } recorded`
      : "Defect count unavailable";

  const showFailedUnitsNote =
    qualityFpy.failedUnits !== null &&
    qualityFpy.recordedDefects !== null &&
    qualityFpy.failedUnits !== qualityFpy.recordedDefects;

  return (
    <section aria-label="Manufacturing Performance KPIs" className="space-y-3">
      {/* Reporting Period Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span
          data-testid="kpi-reporting-period-label"
          className="text-xs font-semibold text-slate-500 dark:text-stone-400 uppercase tracking-wider"
        >
          {periodInfo.label}
        </span>
        <span
          data-testid="kpi-reporting-period-window"
          className="text-xs font-mono text-slate-500 dark:text-stone-400"
        >
          {periodInfo.windowText}
        </span>
      </div>

      {/* Industrial Performance Gauges */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Card 1: Production Floor Yield */}
        <Card
          data-testid="kpi-card-production-yield"
          className="p-5 sm:p-6 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-xs font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wider">
              Production Floor Yield
            </h3>
            <Badge variant={floorYield.badgeVariant}>{floorYield.status}</Badge>
          </div>

          <GaugeMeter
            value={floorYield.gaugeValue}
            displayValue={floorYield.displayText}
            title="Yield Rate"
            target={floorYield.targetPercent}
            color={floorYield.gaugeColor}
            subtitle={
              <div className="flex flex-col items-center gap-1">
                <span className="text-slate-600 dark:text-stone-300 tabular-nums">
                  {formatMetricNumber(floorYield.actualUnits)} actual /{" "}
                  {formatMetricNumber(floorYield.plannedUnits)} planned units
                </span>
                <span className="text-[11px] font-mono text-slate-400 dark:text-stone-500">
                  Target &ge; {floorYield.targetPercent}%
                </span>
              </div>
            }
          />
        </Card>

        {/* Card 2: Quality First-Pass Yield (FPY) */}
        <Card
          data-testid="kpi-card-quality-fpy"
          className="p-5 sm:p-6 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-xs font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wider">
              Quality First-Pass Yield (FPY)
            </h3>
            <Badge variant={qualityFpy.badgeVariant}>{qualityFpy.status}</Badge>
          </div>

          <GaugeMeter
            value={qualityFpy.gaugeValue}
            displayValue={qualityFpy.displayText}
            title="First-Pass Yield"
            target={qualityFpy.targetPercent}
            warningThreshold={qualityFpy.warningThresholdPercent}
            color={qualityFpy.gaugeColor}
            subtitle={
              <div className="flex flex-col items-center gap-1">
                <span className="text-slate-600 dark:text-stone-300 tabular-nums">
                  {fpyDefectText} across {formatMetricNumber(qualityFpy.inspectedUnits)} inspected units
                  {showFailedUnitsNote
                    ? ` (${formatMetricNumber(qualityFpy.failedUnits)} failed units)`
                    : ""}
                </span>
                <span className="text-[11px] font-mono text-slate-400 dark:text-stone-500">
                  Target &ge; {qualityFpy.targetPercent}%
                </span>
                {qualityFpy.limitationNote && (
                  <span className="text-[11px] text-slate-400 dark:text-stone-500">
                    {qualityFpy.limitationNote}
                  </span>
                )}
              </div>
            }
          />
        </Card>
      </div>
    </section>
  );
}
