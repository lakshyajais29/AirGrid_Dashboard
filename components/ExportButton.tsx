"use client";

import { useOperationalStore } from "@/hooks/useOperationalState";
import { getAQIHex, CATEGORY_LABELS, getAQICategory } from "@/lib/aqi-utils";

const TYPE_ICON: Record<string, string> = {
  enforcement: "⚖", deployment: "📡", advisory: "📢", infrastructure: "🛣",
};

export function ExportButton() {
  const { wards, operationalState, lastAdvisory, flightGeoJSON } = useOperationalStore();

  function handleExport() {
    const now = new Date();
    const dateStr = now.toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
    const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
    const cityAvg = wards.length
      ? Math.round(wards.reduce((s, w) => s + w.aqi.current, 0) / wards.length)
      : "—";
    const worst5 = [...wards].sort((a, b) => b.aqi.current - a.aqi.current).slice(0, 5);

    const stateColor =
      operationalState === "INCIDENT" ? "#E53935" :
        operationalState === "ELEVATED" ? "#FFB300" : "#4CAF50";

    const wardRows = worst5.map((w) => {
      const topSource = Object.entries(w.source.breakdown)
        .sort(([, a], [, b]) => b - a)[0];
      return `
        <tr>
          <td>${w.name}</td>
          <td style="color:${getAQIHex(w.aqi.current)};font-weight:700">${w.aqi.current}</td>
          <td>${CATEGORY_LABELS[getAQICategory(w.aqi.current)]}</td>
          <td>${w.aqi.pm25_ugm3.toFixed(1)} µg/m³</td>
          <td style="text-transform:capitalize">${topSource[0]} (${topSource[1]}%)</td>
          <td>${w.trend.direction === "rising" ? "↑" : w.trend.direction === "falling" ? "↓" : "→"} ${Math.abs(w.trend.rate_of_change)}/h</td>
          <td>${w.incident ? "⚠ ACTIVE" : "—"}</td>
        </tr>`;
    }).join("");

    const aiSection = lastAdvisory ? `
      <h2>AI Advisory <span style="font-size:11px;color:#888;font-weight:400">(Mistral AI)</span></h2>
      <p style="color:#555;font-size:12px;margin-bottom:12px">${lastAdvisory.summary}</p>
      <table>
        <thead><tr>
          <th>#</th><th>Type</th><th>Action</th><th>Impact</th><th>Timeline</th>
        </tr></thead>
        <tbody>
          ${lastAdvisory.recommendations.map((r) => `
            <tr>
              <td>${r.priority}</td>
              <td>${TYPE_ICON[r.type] ?? ""} ${r.type}</td>
              <td>
                <strong>${r.title}</strong><br>
                <span style="color:#555;font-size:11px">${r.action}</span><br>
                <em style="color:#888;font-size:10px">${r.rationale}</em>
              </td>
              <td style="color:${r.impact === "HIGH" ? "#c62828" : r.impact === "MEDIUM" ? "#e65100" : "#2e7d32"};font-weight:700">${r.impact}</td>
              <td>${r.timeline}</td>
            </tr>`).join("")}
        </tbody>
      </table>` : `<p style="color:#999;font-style:italic">AI Advisory not generated for this report. Click "✦ Generate Advisory" in the dashboard and re-export to include it.</p>`;

    const droneSection = flightGeoJSON ? `
      <h2>Drone Flight Summary</h2>
      <table>
        <thead><tr><th>Metric</th><th>Value</th></tr></thead>
        <tbody>
          <tr><td>Flights</td><td>${flightGeoJSON.metadata.flights}</td></tr>
          <tr><td>Total Points</td><td>${flightGeoJSON.metadata.total_points}</td></tr>
          <tr><td>Average AQI</td><td>${flightGeoJSON.metadata.avg_aqi.toFixed(1)}</td></tr>
          <tr><td>Peak AQI</td><td>${flightGeoJSON.metadata.peak_aqi}</td></tr>
          <tr><td>Hotspots</td><td>${flightGeoJSON.metadata.hotspot_count}</td></tr>
        </tbody>
      </table>` : "";

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>AirGrid OS — Delhi NCT Air Quality Briefing — ${dateStr}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, sans-serif; font-size: 13px; color: #1a1a1a; padding: 32px; max-width: 900px; margin: 0 auto; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1a237e; padding-bottom: 12px; margin-bottom: 20px; }
  .logo { font-size: 22px; font-weight: 700; color: #1a237e; }
  .logo span { font-size: 12px; display: block; font-weight: 400; color: #555; }
  .meta { text-align: right; font-size: 11px; color: #555; }
  .status-badge { display: inline-block; padding: 3px 10px; border-radius: 99px; font-weight: 700; font-size: 11px; color: #fff; background: ${stateColor}; margin: 4px 0; }
  h2 { font-size: 13px; font-weight: 700; color: #1a237e; border-bottom: 1px solid #e0e0e0; padding-bottom: 4px; margin: 20px 0 10px; text-transform: uppercase; letter-spacing: 0.05em; }
  .kpi-row { display: flex; gap: 16px; margin-bottom: 4px; }
  .kpi { background: #f5f5f5; border: 1px solid #e0e0e0; border-radius: 6px; padding: 10px 16px; flex: 1; text-align: center; }
  .kpi-val { font-size: 24px; font-weight: 700; }
  .kpi-label { font-size: 10px; color: #888; text-transform: uppercase; letter-spacing: 0.08em; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { background: #1a237e; color: #fff; padding: 6px 8px; text-align: left; font-size: 10px; text-transform: uppercase; }
  td { padding: 6px 8px; border-bottom: 1px solid #eee; vertical-align: top; }
  tr:nth-child(even) td { background: #fafafa; }
  .footer { margin-top: 24px; padding-top: 12px; border-top: 1px solid #e0e0e0; font-size: 10px; color: #aaa; display: flex; justify-content: space-between; }
  @media print { body { padding: 16px; } }
</style>
</head>
<body>
<div class="header">
  <div class="logo">AirGrid OS <span>Delhi Municipal Corporation (MCD) — Air Quality Management Cell</span></div>
  <div class="meta">
    <div><strong>Date:</strong> ${dateStr}</div>
    <div><strong>Time:</strong> ${timeStr} IST</div>
    <div><strong>Generated by:</strong> AirGrid OS v1.0</div>
  </div>
</div>

<div class="kpi-row">
  <div class="kpi">
    <div class="kpi-val" style="color:${stateColor}">${operationalState}</div>
    <div class="kpi-label">Operational State</div>
  </div>
  <div class="kpi">
    <div class="kpi-val">${cityAvg}</div>
    <div class="kpi-label">City Average AQI</div>
  </div>
  <div class="kpi">
    <div class="kpi-val">${wards.filter((w) => w.incident).length}</div>
    <div class="kpi-label">Active Incidents</div>
  </div>
  <div class="kpi">
    <div class="kpi-val">${wards.length}</div>
    <div class="kpi-label">Wards Monitored</div>
  </div>
</div>

<h2>Critical Wards (Top 5 by AQI)</h2>
<table>
  <thead><tr>
    <th>Ward</th><th>AQI</th><th>Category</th><th>PM2.5</th><th>Primary Source</th><th>Trend</th><th>Incident</th>
  </tr></thead>
  <tbody>${wardRows}</tbody>
</table>

${aiSection}
${droneSection}

<div class="footer">
  <span>AirGrid OS — Government Air Quality Command Center</span>
  <span>Delhi NCT, India · CPCB / DPCC Standards · GRAP Framework</span>
</div>

<script>window.onload = () => window.print();</script>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  }

  return (
    <button
      onClick={handleExport}
      title="Export PDF Briefing"
      className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-semibold transition-opacity hover:opacity-80"
      style={{
        background: "rgba(56,139,253,0.10)",
        border: "1px solid rgba(56,139,253,0.2)",
        color: "#388BFD",
      }}
    >
      ↓ Export
    </button>
  );
}
