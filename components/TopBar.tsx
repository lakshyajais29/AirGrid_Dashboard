"use client";

import { useEffect, useState } from "react";
import { useOperationalStore } from "@/hooks/useOperationalState";
import { ExportButton } from "./ExportButton";

const STATE_CONFIG = {
  AMBIENT: { label: "AMBIENT", color: "#4CAF50", bg: "rgba(76,175,80,0.10)", blink: false },
  ELEVATED: { label: "ELEVATED", color: "#FFB300", bg: "rgba(255,179,0,0.10)", blink: false },
  INCIDENT: { label: "INCIDENT", color: "#E53935", bg: "rgba(229,57,53,0.12)", blink: true },
};

function formatTime(d: Date) {
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}
function formatDate(d: Date) {
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
function cityAvgColor(aqi: number): string {
  if (aqi <= 50)  return "#3FB950";
  if (aqi <= 100) return "#D29922";
  if (aqi <= 150) return "#E3622A";
  if (aqi <= 200) return "#F85149";
  return "#C678DD";
}

export function TopBar({
  dataAge,
  sidebarOpen = true,
  onToggleSidebar,
}: {
  dataAge: number;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}) {
  const { operationalState, wards } = useOperationalStore();
  const cfg = STATE_CONFIG[operationalState];
  const incidentCount = wards.filter((w) => w.incident).length;

  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const cityAvg = wards.length > 0
    ? Math.round(wards.reduce((sum, w) => sum + w.aqi.current, 0) / wards.length)
    : null;

  return (
    <header
      className="flex items-center justify-between px-4 border-b shrink-0"
      style={{
        height: 44,
        background: "#0D1117",
        borderColor: "#21262D",
      }}
    >
      {/* Left: logo + system name + city average */}
      <div className="flex items-center gap-3">
        <div
          className="w-6 h-6 rounded flex items-center justify-center text-xs font-bold"
          style={{ background: "#1F6FEB", color: "#fff" }}
        >
          AG
        </div>
        <span className="text-sm font-semibold tracking-wide" style={{ color: "#E6EDF3" }}>
          AirGrid OS
        </span>
        <span className="text-xs" style={{ color: "#8B949E" }}>
          Command Center · Delhi NCT
        </span>
        {cityAvg !== null && (
          <>
            <div className="w-px h-4" style={{ background: "#21262D" }} />
            <span className="text-[10px]" style={{ color: "#484F58" }}>City Avg</span>
            <span className="font-mono text-[15px] font-bold" style={{ color: cityAvgColor(cityAvg) }}>
              {cityAvg}
            </span>
          </>
        )}
      </div>

      {/* Center: operational state badge */}
      <div
        className="flex items-center gap-2 rounded-full font-semibold tracking-widest"
        style={{ background: cfg.bg, border: `1px solid ${cfg.color}40`, color: cfg.color, fontSize: 10, padding: "4px 10px" }}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${cfg.blink ? "animate-blink" : ""}`}
          style={{ background: cfg.color }}
        />
        {cfg.label}
        {incidentCount > 0 && (
          <span
            className="ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold animate-blink"
            style={{ background: "#E53935", color: "#fff" }}
          >
            {incidentCount}
          </span>
        )}
      </div>

      {/* Right: export + data freshness + date + clock + sidebar toggle */}
      <div className="flex items-center gap-4">
        <ExportButton />
        <div className="flex items-center gap-1.5">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ background: dataAge > 45 ? "#FFB300" : "#4CAF50" }}
          />
          <span className="font-mono text-[10px]" style={{ color: "#8B949E" }}>
            {dataAge < 60 ? `${dataAge}s ago` : `${Math.floor(dataAge / 60)}m ago`}
          </span>
        </div>
        <div className="w-px h-4" style={{ background: "#21262D" }} />
        <div className="flex flex-col items-end">
          <span className="font-mono text-[11px] font-semibold" style={{ color: "#8B949E" }}>
            {formatTime(now)}
          </span>
          <span className="font-mono text-[9px]" style={{ color: "#484F58" }}>
            {formatDate(now)}
          </span>
        </div>
        {onToggleSidebar && (
          <>
            <div className="w-px h-4" style={{ background: "#21262D" }} />
            <button
              onClick={onToggleSidebar}
              title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              style={{
                width: 28,
                height: 28,
                borderRadius: 4,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: sidebarOpen ? "rgba(31,111,235,0.12)" : "transparent",
                border: `1px solid ${sidebarOpen ? "rgba(31,111,235,0.3)" : "#30363D"}`,
                color: sidebarOpen ? "#388BFD" : "#8B949E",
                cursor: "pointer",
                flexShrink: 0,
                transition: "background 0.2s ease, border-color 0.2s ease, color 0.2s ease",
              }}
            >
              {/* Panel-right icon — two columns */}
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                <rect x="1" y="1" width="4" height="12" rx="1" opacity="0.45" />
                <rect x="7" y="1" width="6" height="12" rx="1" />
              </svg>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
