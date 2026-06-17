"use client";

import { useOperationalStore } from "@/hooks/useOperationalState";
import { AQIPressureRing } from "./AQIPressureRing";
import { getAQIHex, getAQICategory, CATEGORY_LABELS } from "@/lib/aqi-utils";

export function WardDetailStrip() {
  const { wards, selectedWardId } = useOperationalStore();
  const ward = wards.find((w) => w.id === selectedWardId) ?? wards[0];

  if (!ward) {
    return (
      <div
        style={{
          padding: "16px 12px",
          color: "#484F58",
          fontSize: 12,
          textAlign: "center",
          borderBottom: "1px solid #21262D",
        }}
      >
        Select a ward to view details
      </div>
    );
  }

  const color      = getAQIHex(ward.aqi.current);
  const category   = getAQICategory(ward.aqi.current);
  const trendArrow = ward.trend.direction === "rising" ? "↑" : ward.trend.direction === "falling" ? "↓" : "→";
  const arrowColor = ward.trend.direction === "rising" ? "#F85149" : ward.trend.direction === "falling" ? "#3fb950" : "#8b949e";
  const roc        = Math.abs(ward.trend.rate_of_change);

  return (
    <div
      style={{
        padding: "16px 14px 14px",
        display: "flex",
        flexDirection: "column",
        gap: 12,
        borderBottom: "1px solid #21262D",
        background: "#0d1117",
      }}
    >
      {/* Ward identity + AQI ring */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ flexShrink: 0 }}>
          <AQIPressureRing data={ward} size={76} />
        </div>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          <span
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: "#e6edf3",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {ward.name}
          </span>
          <span style={{ fontSize: 11, color }}>{CATEGORY_LABELS[category]}</span>
          <span
            style={{
              fontFamily: "var(--font-jetbrains, monospace)",
              fontSize: 10,
              color: "#8b949e",
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ color: arrowColor }}>{trendArrow}</span>
            {" "}{roc} AQI/h{"  ·  "}avg {ward.trend.aqi_24h_avg}
          </span>
        </div>
      </div>

      {/* 2×2 pollutant stat grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <StatCard label="PM2.5" value={ward.aqi.pm25_ugm3.toFixed(1)} unit="µg/m³" color={color} />
        <StatCard label="PM10"  value={ward.aqi.pm10_ugm3.toFixed(1)} unit="µg/m³" color={color} />
        <StatCard label="NO₂"   value={ward.aqi.no2_ppb.toFixed(0)}   unit="ppb"   color={color} />
        <StatCard label="O₃"    value={ward.aqi.o3_ppb.toFixed(0)}    unit="ppb"   color="#8b949e" />
      </div>
    </div>
  );
}

function StatCard({
  label, value, unit, color,
}: {
  label: string; value: string; unit: string; color: string;
}) {
  return (
    <div
      style={{
        background: "#161B22",
        borderRadius: 7,
        padding: "8px 12px",
        border: "1px solid #21262d",
        display: "flex",
        flexDirection: "column",
        gap: 3,
      }}
    >
      <span
        style={{
          fontSize: 9,
          color: "#8b949e",
          textTransform: "uppercase",
          letterSpacing: "0.07em",
        }}
      >
        {label}
      </span>
      <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
        <span
          style={{
            fontFamily: "var(--font-jetbrains, monospace)",
            fontSize: 19,
            fontWeight: 700,
            color,
            lineHeight: 1,
          }}
        >
          {value}
        </span>
        <span style={{ fontSize: 10, color: "#8b949e" }}>{unit}</span>
      </div>
    </div>
  );
}
