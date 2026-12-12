import React from "react";

export interface HorizontalBarItem {
  label: string;
  subLabel?: string;
  value: number;
  maxValue?: number;
  formattedValue?: string;
  secondaryLabel?: string;
  color?: string;
}

interface HorizontalBarChartProps {
  items: HorizontalBarItem[];
  emptyMessage?: string;
  defaultColor?: string;
  ariaLabel?: string;
}

export const HorizontalBarChart: React.FC<HorizontalBarChartProps> = ({
  items,
  emptyMessage = "No data available for visualization.",
  defaultColor = "var(--brand-accent, #EA580C)",
  ariaLabel = "Horizontal bar chart",
}) => {
  if (!items || items.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-slate-400 dark:text-stone-500 italic">
        {emptyMessage}
      </div>
    );
  }

  const globalMax = Math.max(
    ...items.map((it) => Math.max(Number(it.value) || 0, Number(it.maxValue) || 0)),
    1
  );

  return (
    <div role="img" aria-label={ariaLabel} className="space-y-3">
      {items.map((item, idx) => {
        const val = Math.max(0, Number(item.value) || 0);
        const denom = item.maxValue && item.maxValue > 0 ? item.maxValue : globalMax;
        const pct = Math.min(100, Math.max(val > 0 ? 3 : 0, (val / denom) * 100));
        const fill = item.color || defaultColor;

        return (
          <div key={`${item.label}-${idx}`} className="space-y-1">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <div className="min-w-0 flex items-baseline gap-1.5">
                <span className="font-medium text-slate-800 dark:text-stone-200 truncate">
                  {item.label}
                </span>
                {item.subLabel && (
                  <span className="font-mono text-[10px] text-slate-400 dark:text-stone-500 shrink-0">
                    {item.subLabel}
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-1.5 shrink-0 font-mono tabular-nums">
                <span className="font-semibold text-slate-900 dark:text-stone-100">
                  {item.formattedValue ?? val.toLocaleString("en-US")}
                </span>
                {item.secondaryLabel && (
                  <span className="text-[10px] text-slate-400 dark:text-stone-500">
                    {item.secondaryLabel}
                  </span>
                )}
              </div>
            </div>
            <div className="h-2.5 w-full rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, backgroundColor: fill }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  centerValue?: string | number;
  centerLabel?: string;
  emptyMessage?: string;
  ariaLabel?: string;
}

export const DonutChart: React.FC<DonutChartProps> = ({
  segments,
  centerValue,
  centerLabel,
  emptyMessage = "No records available.",
  ariaLabel = "Distribution donut chart",
}) => {
  const nonZero = segments.filter((s) => Number(s.value) > 0);
  const total = nonZero.reduce((sum, s) => sum + Number(s.value), 0);

  if (total === 0) {
    return (
      <div className="py-8 text-center text-xs text-slate-400 dark:text-stone-500 italic">
        {emptyMessage}
      </div>
    );
  }

  const size = 148;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const arcs = nonZero.reduce<
    Array<DonutSegment & { length: number; offset: number }>
  >((acc, seg) => {
    const prevLength = acc.reduce((s, item) => s + item.length, 0);
    const length = (Number(seg.value) / total) * circumference;
    acc.push({
      ...seg,
      length,
      offset: -prevLength,
    });
    return acc;
  }, []);

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="flex flex-col sm:flex-row items-center gap-6"
    >
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            className="stroke-stone-100 dark:stroke-stone-800"
            strokeWidth={strokeWidth}
          />
          {arcs.map((arc, i) => (
            <circle
              key={`${arc.label}-${i}`}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${arc.length} ${circumference}`}
              strokeDashoffset={arc.offset}
              strokeLinecap="butt"
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-stone-100 leading-none">
            {centerValue ?? total}
          </span>
          {centerLabel && (
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 mt-1">
              {centerLabel}
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 min-w-0">
        {segments.map((seg, i) => {
          const val = Number(seg.value) || 0;
          const pct = total > 0 ? Math.round((val / total) * 100) : 0;
          return (
            <div
              key={`${seg.label}-${i}`}
              className="flex items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="text-slate-700 dark:text-stone-300 font-medium truncate">
                  {seg.label}
                </span>
              </div>
              <div className="flex items-baseline gap-2 shrink-0 font-mono tabular-nums">
                <span className="font-bold text-slate-900 dark:text-stone-100">
                  {val.toLocaleString("en-US")}
                </span>
                <span className="text-[10px] text-slate-400 dark:text-stone-500 w-8 text-right">
                  {pct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface GroupedBarItem {
  label: string;
  subLabel?: string;
  primary: number;
  secondary: number;
}

interface GroupedBarChartProps {
  items: GroupedBarItem[];
  primaryLabel: string;
  secondaryLabel: string;
  primaryColor?: string;
  secondaryColor?: string;
  unit?: string;
  emptyMessage?: string;
  ariaLabel?: string;
}

export const GroupedBarChart: React.FC<GroupedBarChartProps> = ({
  items,
  primaryLabel,
  secondaryLabel,
  primaryColor = "#94A3B8",
  secondaryColor = "#2563EB",
  unit = "",
  emptyMessage = "No comparative data available.",
  ariaLabel = "Grouped bar chart",
}) => {
  const visible = items.slice(0, 8);
  if (visible.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-slate-400 dark:text-stone-500 italic">
        {emptyMessage}
      </div>
    );
  }

  const maxVal = Math.max(
    ...visible.flatMap((g) => [Number(g.primary) || 0, Number(g.secondary) || 0]),
    1
  );

  const chartHeight = 160;
  const barAreaTop = 10;
  const barAreaBottom = 26;
  const usableHeight = chartHeight - barAreaTop - barAreaBottom;
  const leftPad = 38;
  const rightPad = 12;
  const groupWidth = 76;
  const svgWidth = Math.max(360, leftPad + rightPad + visible.length * groupWidth);

  const ticks = [1, 0.5, 0];

  return (
    <div role="img" aria-label={ariaLabel} className="space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-4 text-xs">
        <div className="flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-xs"
            style={{ backgroundColor: primaryColor }}
          />
          <span className="text-slate-600 dark:text-stone-300 font-medium">
            {primaryLabel}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-xs"
            style={{ backgroundColor: secondaryColor }}
          />
          <span className="text-slate-600 dark:text-stone-300 font-medium">
            {secondaryLabel}
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${chartHeight}`}
          className="w-full h-44 min-w-[360px]"
        >
          {ticks.map((ratio, idx) => {
            const y = barAreaTop + usableHeight * (1 - ratio);
            const tickVal = Math.round(maxVal * ratio);
            return (
              <g key={idx}>
                <line
                  x1={leftPad}
                  x2={svgWidth - rightPad}
                  y1={y}
                  y2={y}
                  className="stroke-stone-200 dark:stroke-stone-800"
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                  strokeWidth={1}
                />
                <text
                  x={leftPad - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-stone-500 text-[9px] font-mono"
                >
                  {tickVal}
                </text>
              </g>
            );
          })}

          {visible.map((g, i) => {
            const centerX = leftPad + i * groupWidth + groupWidth / 2;
            const barW = 16;
            const gap = 4;
            const pVal = Math.max(0, Number(g.primary) || 0);
            const sVal = Math.max(0, Number(g.secondary) || 0);
            const pH = (pVal / maxVal) * usableHeight;
            const sH = (sVal / maxVal) * usableHeight;
            const baseY = barAreaTop + usableHeight;

            return (
              <g key={`${g.label}-${i}`}>
                <rect
                  x={centerX - barW - gap / 2}
                  y={baseY - pH}
                  width={barW}
                  height={Math.max(pH, pVal > 0 ? 2 : 0)}
                  rx={2}
                  fill={primaryColor}
                >
                  <title>{`${g.label} — ${primaryLabel}: ${pVal}${unit ? ` ${unit}` : ""}`}</title>
                </rect>
                <rect
                  x={centerX + gap / 2}
                  y={baseY - sH}
                  width={barW}
                  height={Math.max(sH, sVal > 0 ? 2 : 0)}
                  rx={2}
                  fill={secondaryColor}
                >
                  <title>{`${g.label} — ${secondaryLabel}: ${sVal}${unit ? ` ${unit}` : ""}`}</title>
                </rect>
                <text
                  x={centerX}
                  y={chartHeight - 8}
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-stone-400 text-[9px] font-mono"
                >
                  {g.label.length > 11 ? `${g.label.slice(0, 10)}…` : g.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export interface SegmentedStripItem {
  label: string;
  value: number;
  color: string;
}

interface SegmentedStripProps {
  title: string;
  segments: SegmentedStripItem[];
  totalLabel?: string;
}

export const SegmentedStrip: React.FC<SegmentedStripProps> = ({
  title,
  segments,
  totalLabel = "total",
}) => {
  const total = segments.reduce((sum, s) => sum + Math.max(0, Number(s.value) || 0), 0);
  if (total === 0) return null;

  return (
    <div className="bg-white dark:bg-[#18181B] rounded-2xl border border-stone-200/80 dark:border-stone-800 px-4 py-3 shadow-2xs space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-slate-600 dark:text-stone-300 uppercase tracking-wider text-[11px]">
          {title}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {segments.map((seg, i) => (
            <span
              key={`${seg.label}-${i}`}
              className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-stone-300 font-medium"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span>{seg.label}:</span>
              <strong className="font-mono tabular-nums text-slate-900 dark:text-stone-100">
                {seg.value}
              </strong>
            </span>
          ))}
          <span className="text-[11px] font-mono text-slate-400 dark:text-stone-500">
            ({total} {totalLabel})
          </span>
        </div>
      </div>

      <div className="h-2 w-full rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden flex">
        {segments
          .filter((s) => Number(s.value) > 0)
          .map((seg, i) => {
            const pct = (Number(seg.value) / total) * 100;
            return (
              <div
                key={`${seg.label}-bar-${i}`}
                style={{ width: `${pct}%`, backgroundColor: seg.color }}
                className="h-full transition-all duration-300"
                title={`${seg.label}: ${seg.value} (${Math.round(pct)}%)`}
              />
            );
          })}
      </div>
    </div>
  );
};
