import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  KPI_COLORS,
  computeProductionFloorYield,
  computeQualityFirstPassYield,
  formatReportingPeriod,
} from "../src/utils/manufacturingKpis.ts";

describe("computeProductionFloorYield", () => {
  it("computes percentage from actual vs planned units and applies 2-tier red/green colors", () => {
    const below = computeProductionFloorYield({
      total_actual_quantity: 976,
      total_planned_quantity: 1400,
    });
    assert.equal(below.displayText, "69.7%");
    assert.equal(below.targetPercent, 95);
    assert.equal(below.status, "Below Target");
    assert.equal(below.badgeVariant, "error");
    assert.equal(below.gaugeColor, KPI_COLORS.critical);

    // Within 90-94.9% must still be RED (no amber tier for Production Floor Yield)
    const nearBelow = computeProductionFloorYield({
      total_actual_quantity: 92,
      total_planned_quantity: 100,
    });
    assert.equal(nearBelow.displayText, "92%");
    assert.equal(nearBelow.status, "Below Target");
    assert.equal(nearBelow.gaugeColor, KPI_COLORS.critical);

    // Boundary 94.96% must not round up to 95% while Below Target
    const boundaryBelow = computeProductionFloorYield({
      total_actual_quantity: 9496,
      total_planned_quantity: 10000,
    });
    assert.equal(boundaryBelow.displayText, "94.9%");
    assert.equal(boundaryBelow.status, "Below Target");
    assert.equal(boundaryBelow.gaugeColor, KPI_COLORS.critical);

    const onTarget = computeProductionFloorYield({
      total_actual_quantity: 950,
      total_planned_quantity: 1000,
    });
    assert.equal(onTarget.displayText, "95%");
    assert.equal(onTarget.status, "On Target");
    assert.equal(onTarget.badgeVariant, "success");
    assert.equal(onTarget.gaugeColor, KPI_COLORS.success);

    const above = computeProductionFloorYield({
      total_actual_quantity: 1050,
      total_planned_quantity: 1000,
    });
    assert.equal(above.displayText, "105%");
    assert.equal(above.gaugeValue, 100);
    assert.equal(above.status, "Above Target");
    assert.equal(above.gaugeColor, KPI_COLORS.success);
  });

  it("handles zero planned units safely without NaN", () => {
    const empty = computeProductionFloorYield({
      total_actual_quantity: 0,
      total_planned_quantity: 0,
    });
    assert.equal(empty.hasData, false);
    assert.equal(empty.displayText, "0%");
    assert.equal(empty.status, "No Data");
    assert.equal(empty.gaugeColor, KPI_COLORS.neutral);
  });
});

describe("computeQualityFirstPassYield", () => {
  it("computes FPY from passed units and never conflates recorded defects with failed units", () => {
    // 430 inspected, 426 passed (4 failed units), but 12 total defects recorded across those 4 units
    const res = computeQualityFirstPassYield({
      total_inspected_quantity: 430,
      total_passed_quantity: 426,
      total_failed_quantity: 4,
      total_defects_recorded: 12,
    });

    assert.equal(res.inspectedUnits, 430);
    assert.equal(res.firstPassUnits, 426);
    assert.equal(res.failedUnits, 4);
    assert.equal(res.recordedDefects, 12);
    assert.equal(res.displayText, "99.1%");
    assert.equal(res.status, "Above Target");
    assert.equal(res.gaugeColor, KPI_COLORS.success);
    assert.equal(res.isFirstPassEstimated, true);
    assert.ok(res.limitationNote);
  });

  it("marks isFirstPassEstimated=false when explicit first_pass_passed_quantity is provided", () => {
    const res = computeQualityFirstPassYield({
      total_inspected_quantity: 200,
      first_pass_passed_quantity: 196,
      total_passed_quantity: 199,
      total_failed_quantity: 1,
      total_defects_recorded: 2,
    });

    assert.equal(res.firstPassUnits, 196);
    assert.equal(res.displayText, "98%");
    assert.equal(res.status, "On Target");
    assert.equal(res.gaugeColor, KPI_COLORS.success);
    assert.equal(res.isFirstPassEstimated, false);
    assert.equal(res.limitationNote, null);
  });

  it("applies 3-tier red, amber/yellow, and green thresholds around 98% target", () => {
    const green = computeQualityFirstPassYield({
      total_inspected_quantity: 100,
      total_passed_quantity: 98,
      total_defects_recorded: 2,
    });
    assert.equal(green.status, "On Target");
    assert.equal(green.badgeVariant, "success");
    assert.equal(green.gaugeColor, KPI_COLORS.success);

    const yellow = computeQualityFirstPassYield({
      total_inspected_quantity: 100,
      total_passed_quantity: 96,
      total_defects_recorded: 4,
    });
    assert.equal(yellow.status, "Below Target");
    assert.equal(yellow.badgeVariant, "warning");
    assert.equal(yellow.gaugeColor, KPI_COLORS.warning);

    const red = computeQualityFirstPassYield({
      total_inspected_quantity: 100,
      total_passed_quantity: 92,
      total_defects_recorded: 15,
    });
    assert.equal(red.status, "Below Target");
    assert.equal(red.badgeVariant, "error");
    assert.equal(red.gaugeColor, KPI_COLORS.critical);
  });

  it("does not fabricate recordedDefects when total_defects_recorded is omitted", () => {
    const res = computeQualityFirstPassYield({
      total_inspected_quantity: 100,
      total_passed_quantity: 97,
      total_failed_quantity: 3,
    });
    assert.equal(res.recordedDefects, null);
    assert.equal(res.displayText, "97%");
  });
});

describe("formatReportingPeriod", () => {
  it("formats daily, 7d, 30d, custom, and all-time reporting periods", () => {
    assert.deepEqual(
      formatReportingPeriod({ range: "custom", start_date: "2026-12-06", end_date: "2026-12-06" }),
      { label: "Daily Production Performance", windowText: "2026-12-06" }
    );

    assert.deepEqual(
      formatReportingPeriod({ range: "30d", start_date: "2026-11-06", end_date: "2026-12-06" }),
      { label: "30-Day Production Performance", windowText: "2026-11-06 – 2026-12-06" }
    );

    assert.deepEqual(
      formatReportingPeriod({ range: "all", start_date: null, end_date: null }),
      { label: "All-Time Production Performance", windowText: "All recorded history" }
    );
  });
});
