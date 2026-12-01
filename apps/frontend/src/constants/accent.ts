export type AccentId = "amber" | "ocean" | "mono" | "sage" | "cyan";

export interface AccentOption {
  id: AccentId;
  name: string;
  sub: string;
  hex: string;
}

export const ACCENT_OPTIONS: AccentOption[] = [
  { id: "amber", name: "Amber", sub: "Warm industrial (default)", hex: "#EA580C" },
  { id: "ocean", name: "Ocean", sub: "Calm precision blue", hex: "#2563EB" },
  { id: "cyan", name: "Cyan", sub: "Sensor & telemetry blue", hex: "#0284C7" },
  { id: "mono", name: "Mono", sub: "Black and graphite", hex: "#18181B" },
  { id: "sage", name: "Sage", sub: "Cleanroom soft green", hex: "#059669" },
];

export function normalizeAccentColor(raw: string | null | undefined): AccentId {
  // Migrate retired red-like "coral" accent cleanly to non-status "cyan"
  if (raw === "coral") return "cyan";
  if (raw === "amber" || raw === "ocean" || raw === "mono" || raw === "sage" || raw === "cyan") {
    return raw;
  }
  return "amber";
}
