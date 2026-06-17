import type { AQICategory } from "./types";

export function getAQICategory(aqi: number): AQICategory {
  if (aqi <= 50)  return "GOOD";
  if (aqi <= 100) return "MODERATE";
  if (aqi <= 150) return "UNHEALTHY";
  if (aqi <= 200) return "VERY_UNHEALTHY";
  return "HAZARDOUS";
}

export function getAQIColor(aqi: number): string {
  if (aqi <= 50)  return "#3FB950";
  if (aqi <= 100) return "#D29922";
  if (aqi <= 150) return "#E3622A";
  if (aqi <= 200) return "#F85149";
  return "#C678DD";
}

// Hex-safe colors for SVG fill
export function getAQIHex(aqi: number): string {
  if (aqi <= 50)  return "#3FB950";
  if (aqi <= 100) return "#D29922";
  if (aqi <= 150) return "#E3622A";
  if (aqi <= 200) return "#F85149";
  return "#C678DD";
}

export function getAQIBgTint(aqi: number): string {
  if (aqi <= 50)  return "rgba(76,175,80,0.06)";
  if (aqi <= 100) return "rgba(255,179,0,0.06)";
  if (aqi <= 150) return "rgba(255,109,0,0.08)";
  if (aqi <= 200) return "rgba(229,57,53,0.10)";
  return "rgba(136,14,79,0.12)";
}

export const CATEGORY_LABELS: Record<AQICategory, string> = {
  GOOD:          "Good",
  MODERATE:      "Moderate",
  UNHEALTHY:     "Unhealthy",
  VERY_UNHEALTHY:"Very Unhealthy",
  HAZARDOUS:     "Hazardous",
};

export const CATEGORY_BADGE_COLOR: Record<AQICategory, string> = {
  GOOD:          "#3FB950",
  MODERATE:      "#D29922",
  UNHEALTHY:     "#E3622A",
  VERY_UNHEALTHY:"#F85149",
  HAZARDOUS:     "#C678DD",
};

// SVG arc math
export function polarToCartesian(
  cx: number, cy: number, r: number, angleDeg: number
): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export function arcPath(
  cx: number, cy: number, r: number,
  startAngle: number, endAngle: number
): string {
  const s = polarToCartesian(cx, cy, r, startAngle);
  const e = polarToCartesian(cx, cy, r, endAngle);
  const large = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

export function aqiToAngle(aqi: number): number {
  // Maps 0–300 → -135°…+135° (270° sweep)
  const clamped = Math.min(Math.max(aqi, 0), 300);
  return -135 + (clamped / 300) * 270;
}

// Flat-top hexagon SVG points given center + radius
export function hexPoints(cx: number, cy: number, r: number): string {
  return [0, 60, 120, 180, 240, 300]
    .map((deg) => {
      const rad = (deg * Math.PI) / 180;
      return `${(cx + r * Math.cos(rad)).toFixed(2)},${(cy + r * Math.sin(rad)).toFixed(2)}`;
    })
    .join(" ");
}

// Hex center position from grid coordinates
export function hexCenter(
  col: number, row: number,
  size: number, originX: number, originY: number
): { cx: number; cy: number } {
  const colSpacing = size * 1.5;
  const rowSpacing = size * Math.sqrt(3);
  const cx = originX + col * colSpacing;
  const cy = originY + row * rowSpacing + (col % 2 === 1 ? (rowSpacing / 2) : 0);
  return { cx, cy };
}
