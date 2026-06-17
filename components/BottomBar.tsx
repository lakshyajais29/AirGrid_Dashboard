"use client";

import { useOperationalStore } from "@/hooks/useOperationalState";

const BANDS = [
  { color: "#3FB950", label: "Good",       key: "good"      },
  { color: "#D29922", label: "Moderate",   key: "moderate"  },
  { color: "#E3622A", label: "Unhealthy",  key: "unhealthy" },
  { color: "#F85149", label: "V.Unhealthy",key: "veryBad"   },
  { color: "#C678DD", label: "Hazardous",  key: "hazardous" },
] as const;

export function BottomBar() {
  const { wards, droneWardId, issuedOrders } = useOperationalStore();

  const counts = {
    good:      wards.filter((w) => w.aqi.current <= 50).length,
    moderate:  wards.filter((w) => w.aqi.current > 50  && w.aqi.current <= 100).length,
    unhealthy: wards.filter((w) => w.aqi.current > 100 && w.aqi.current <= 150).length,
    veryBad:   wards.filter((w) => w.aqi.current > 150 && w.aqi.current <= 200).length,
    hazardous: wards.filter((w) => w.aqi.current > 200).length,
  };
  const total       = wards.length || 1;
  const ordersCount = Object.keys(issuedOrders).length;

  return (
    <footer
      style={{
        display: "flex",
        alignItems: "center",
        height: "100%",
        gap: 20,
        padding: "0 20px",
        background: "#0D1117",
        borderTop: "1px solid #21262D",
      }}
    >
      {/* Stacked distribution bar */}
      <div className="flex rounded-full overflow-hidden shrink-0" style={{ width: 140, height: 6 }}>
        {BANDS.map(({ color, key }) =>
          counts[key] > 0 ? (
            <div
              key={key}
              style={{ width: `${(counts[key] / total) * 100}%`, background: color }}
            />
          ) : null
        )}
      </div>

      {/* AQI band chips */}
      <div className="flex items-center" style={{ gap: 16 }}>
        {BANDS.map(({ color, label, key }) => (
          <Chip key={key} color={color} label={label} count={counts[key]} />
        ))}
      </div>

      {/* Right side status */}
      <div className="flex items-center ml-auto" style={{ gap: 20, fontSize: 10, color: "#484F58" }}>
        {droneWardId && (
          <span className="flex items-center gap-1.5" style={{ color: "#388BFD" }}>
            <span className="animate-blink">✈</span>
            Drone · {wards.find((w) => w.id === droneWardId)?.name}
          </span>
        )}
        {ordersCount > 0 && (
          <span style={{ color: "#8B949E" }}>
            {ordersCount} order{ordersCount > 1 ? "s" : ""} issued
          </span>
        )}
        <span>{total} zones · Delhi NCT · MCD</span>
      </div>
    </footer>
  );
}

function Chip({ color, label, count }: { color: string; label: string; count: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          background: color,
          opacity: count > 0 ? 1 : 0.25,
          flexShrink: 0,
          display: "inline-block",
          marginRight: 4,
          verticalAlign: "middle",
        }}
      />
      <span
        style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, fontWeight: 700, color: count > 0 ? "#8B949E" : "#30363D" }}
      >
        {count}
      </span>
      <span style={{ fontSize: 10, color: count > 0 ? "#484F58" : "#30363D" }}>{label}</span>
    </div>
  );
}
