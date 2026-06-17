"use client";

import { useOperationalStore } from "@/hooks/useOperationalState";

const SOURCE_META: Record<string, { label: string; color: string; icon: string }> = {
  vehicle:      { label: "Vehicles",     color: "#E3622A", icon: "🚗" },
  construction: { label: "Construction", color: "#D29922", icon: "🏗" },
  industrial:   { label: "Industrial",   color: "#C678DD", icon: "🏭" },
  stubble:      { label: "Stubble",      color: "#3FB950", icon: "🌾" },
  dust:         { label: "Dust",         color: "#888780", icon: "💨" },
};

export function SourceAttributionPanel() {
  const { wards, selectedWardId } = useOperationalStore();
  const ward = wards.find((w) => w.id === selectedWardId) ?? wards[0];

  if (!ward) return null;

  const sorted = (Object.entries(ward.source.breakdown) as [string, number][])
    .sort((a, b) => b[1] - a[1]);

  return (
    <div
      className="flex flex-col border-b"
      style={{ background: "#0D1117", borderColor: "#21262D" }}
    >
      <div className="panel-header">
        <span>Source Attribution</span>
        <span style={{ color: "#8B949E", fontSize: 10, textTransform: "none", letterSpacing: 0 }}>
          {ward.name}
        </span>
      </div>

      <div style={{ padding: "12px 18px", display: "flex", flexDirection: "column", gap: 0 }}>
        {sorted.map(([key, pct]) => {
          const meta = SOURCE_META[key];
          return (
            <div key={key} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              {/* Color swatch */}
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: meta.color,
                  flexShrink: 0,
                  opacity: 0.9,
                }}
              />
              {/* Label */}
              <span
                style={{
                  width: 96,
                  flexShrink: 0,
                  fontSize: 11,
                  color: "#C9D1D9",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {meta.label}
              </span>
              {/* Bar */}
              <div
                style={{
                  flex: 1,
                  height: 7,
                  borderRadius: 3,
                  background: "#21262d",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: "100%",
                    borderRadius: 3,
                    background: meta.color,
                    opacity: 0.88,
                    transition: "width 0.6s ease",
                  }}
                />
              </div>
              {/* Percentage */}
              <span
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#e6edf3",
                  flexShrink: 0,
                  minWidth: 38,
                  textAlign: "right",
                }}
              >
                {pct}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
