"use client";

import { useState } from "react";
import { useOperationalStore } from "@/hooks/useOperationalState";
import { getAQIHex } from "@/lib/aqi-utils";

export function WardListPanel() {
  const { wards, selectedWardId, selectWard } = useOperationalStore();
  const [search, setSearch] = useState("");

  const sorted = [...wards]
    .sort((a, b) => b.aqi.current - a.aqi.current)
    .filter((w) => w.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <aside
      className="flex flex-col border-r overflow-hidden"
      style={{ height: "100%", background: "#0D1117", borderColor: "#21262D" }}
    >
      {/* Header */}
      <div className="panel-header">
        <span>Ward Monitor</span>
        <span className="mono" style={{ color: "#484F58", fontSize: 10 }}>
          {sorted.length}/{wards.length}
        </span>
      </div>

      {/* Search */}
      <div style={{ padding: "6px 10px", borderBottom: "1px solid #21262D", flexShrink: 0 }}>
        <input
          type="text"
          placeholder="Search ward…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            width: "100%",
            padding: "5px 10px",
            borderRadius: 5,
            fontSize: 11,
            outline: "none",
            background: "#161B22",
            border: "1px solid #30363D",
            color: "#C9D1D9",
            boxSizing: "border-box",
          }}
        />
      </div>

      {/* Scrollable list — 30px rows */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {sorted.map((ward) => {
          const color       = getAQIHex(ward.aqi.current);
          const selected    = ward.id === selectedWardId;
          const hasIncident = !!ward.incident;
          const trendArrow  = ward.trend.direction === "rising" ? "↑" : ward.trend.direction === "falling" ? "↓" : "→";

          return (
            <button
              key={ward.id}
              onClick={() => selectWard(ward.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                width: "100%",
                height: 42,
                padding: "0 16px",
                textAlign: "left",
                borderBottom: "1px solid #161B22",
                borderLeft: selected ? "3px solid #1f6feb" : "3px solid transparent",
                background: selected ? "rgba(31,111,235,0.06)" : "transparent",
                cursor: "pointer",
                flexShrink: 0,
                transition: "background 0.15s ease",
              }}
            >
              {/* AQI color dot */}
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: color,
                  flexShrink: 0,
                  opacity: selected ? 1 : 0.75,
                }}
              />

              {/* Pulsing incident dot */}
              {hasIncident && (
                <span
                  className="pulse"
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: "#F85149",
                    boxShadow: "0 0 0 2px #0d1117",
                    flexShrink: 0,
                  }}
                />
              )}

              {/* Ward name */}
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 13,
                  fontWeight: selected ? 600 : 400,
                  color: selected ? "#E6EDF3" : "#8B949E",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  letterSpacing: "0.01em",
                }}
              >
                {ward.name}
              </span>

              {/* Trend arrow */}
              <span
                className="mono"
                style={{
                  fontSize: 11,
                  flexShrink: 0,
                  color: ward.trend.direction === "rising"
                    ? color
                    : ward.trend.direction === "falling"
                    ? "#3fb950"
                    : "#8b949e",
                }}
              >
                {trendArrow}
              </span>

              {/* AQI badge */}
              <span
                className="mono"
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color,
                  flexShrink: 0,
                  minWidth: 36,
                  textAlign: "right",
                  letterSpacing: "0.02em",
                }}
              >
                {ward.aqi.current}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
