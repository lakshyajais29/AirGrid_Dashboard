"use client";

import { useOperationalStore } from "@/hooks/useOperationalState";
import { getAQIHex, hexPoints, hexCenter } from "@/lib/aqi-utils";
import type { WardData } from "@/lib/types";
import dynamic from "next/dynamic";

const DroneMapView = dynamic(() => import("./DroneMapView"), {
  ssr: false,
  loading: () => (
    <div
      className="flex items-center justify-center h-full"
      style={{ background: "#0D1117", color: "#484F58", fontSize: 11 }}
    >
      Loading map…
    </div>
  ),
});

const HEX_SIZE = 42;
// Centered: total grid width = 4*63 + 2*42 = 336; ORIGIN_X = (490 - 336)/2 + 42 = 119
const ORIGIN_X = 119;
// Centered: total grid height ≈ 327; ORIGIN_Y = (340 - 327)/2 + 36 ≈ 43
const ORIGIN_Y = 43;
const SVG_W    = 490;
const SVG_H    = 340;

export function CityMapPanel() {
  const { wards, selectedWardId, droneWardId, selectWard, mapMode, flightGeoJSON } = useOperationalStore();

  const droneWard = droneWardId ? wards.find((w) => w.id === droneWardId) : null;
  const dronePos  = droneWard
    ? hexCenter(droneWard.hex.col, droneWard.hex.row, HEX_SIZE, ORIGIN_X, ORIGIN_Y)
    : null;

  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background: "#0D1117",
      }}
    >
      {/* Mode indicator */}
      <div
        className="absolute top-2 left-3 text-[9px] font-semibold tracking-widest uppercase z-10"
        style={{ color: "#484F58" }}
      >
        {mapMode === "drone" ? "Drone Flight Map" : "City Grid · Delhi NCT"}
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          width: "100%",
          height: "100%",
        }}
      >
        {mapMode === "drone" && flightGeoJSON ? (
          <DroneMapView geojson={flightGeoJSON} />
        ) : (
          <WardHexGrid
            wards={wards}
            selectedWardId={selectedWardId}
            dronePos={dronePos}
            onSelect={selectWard}
          />
        )}
      </div>

      {/* AQI Legend — below the map grid */}
      {mapMode !== "drone" && (
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            height: 24,
            gap: 16,
            padding: "0 12px",
            borderTop: "1px solid #21262d",
            flexShrink: 0,
          }}
        >
          {([
            { color: "#3FB950", label: "Good",        range: "0–50"    },
            { color: "#D29922", label: "Moderate",     range: "51–100"  },
            { color: "#E3622A", label: "Unhealthy",    range: "101–150" },
            { color: "#F85149", label: "V.Unhealthy",  range: "151–200" },
            { color: "#C678DD", label: "Hazardous",    range: "201+"    },
          ] as const).map(({ color, label, range }) => (
            <div key={label} style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block", flexShrink: 0 }} />
              <span style={{ fontSize: 9, color: "#8b949e" }}>{label}</span>
              <span style={{ fontSize: 9, color: "#484f58", fontFamily: "monospace" }}>{range}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function WardHexGrid({
  wards, selectedWardId, dronePos, onSelect,
}: {
  wards: WardData[];
  selectedWardId: string | null;
  dronePos: { cx: number; cy: number } | null;
  onSelect: (id: string) => void;
}) {
  return (
    <svg
      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
      className="w-full h-full"
      style={{ maxHeight: "100%", maxWidth: "100%" }}
    >
      {wards.map((ward) => (
        <HexCell
          key={ward.id}
          ward={ward}
          selected={ward.id === selectedWardId}
          onSelect={() => onSelect(ward.id)}
        />
      ))}

      {/* Drone dot */}
      {dronePos && (
        <g
          className="animate-drone"
          style={{ transformOrigin: `${dronePos.cx}px ${dronePos.cy}px` }}
        >
          <circle cx={dronePos.cx} cy={dronePos.cy} r={10} fill="none" stroke="#1F6FEB" strokeWidth={1.5} opacity={0.5} />
          <circle cx={dronePos.cx} cy={dronePos.cy} r={5}  fill="#388BFD" />
          <circle cx={dronePos.cx} cy={dronePos.cy} r={2}  fill="#fff" opacity={0.9} />
        </g>
      )}

    </svg>
  );
}

function HexCell({
  ward, selected, onSelect,
}: {
  ward: WardData;
  selected: boolean;
  onSelect: () => void;
}) {
  const { cx, cy } = hexCenter(ward.hex.col, ward.hex.row, HEX_SIZE, ORIGIN_X, ORIGIN_Y);
  const color       = getAQIHex(ward.aqi.current);
  const pts         = hexPoints(cx, cy, HEX_SIZE - 2);
  const hasIncident = !!ward.incident;
  const isHazardous = ward.aqi.current > 200;
  const nameParts   = ward.name.split(" ");

  return (
    <g
      onClick={onSelect}
      style={{ cursor: "pointer" }}
      className={isHazardous ? "animate-pulse-ring" : undefined}
    >
      {/* Selection outline */}
      {selected && (
        <polygon
          points={hexPoints(cx, cy, HEX_SIZE + 4)}
          fill="none"
          stroke="#ffffff"
          strokeWidth={2}
          opacity={1}
          style={{ outline: "2px solid #ffffff", outlineOffset: "2px" }}
        />
      )}

      {/* Hex body — solid fill */}
      <polygon
        points={pts}
        fill={color}
        fillOpacity={selected ? 0.65 : 0.50}
        stroke={color}
        strokeWidth={selected ? 2 : 1.5}
        strokeOpacity={selected ? 1.0 : 0.80}
      />

      {/* Incident dot — top-right corner */}
      {hasIncident && (
        <circle
          cx={cx + HEX_SIZE * 0.48}
          cy={cy - HEX_SIZE * 0.48}
          r={4}
          fill="#F85149"
          className="pulse"
        />
      )}

      {/* Ward name — white, 1 or 2 lines */}
      {nameParts.length === 1 ? (
        <text
          x={cx}
          y={cy - 3}
          textAnchor="middle"
          fill="rgba(255,255,255,0.85)"
          fontSize={8}
          fontWeight="600"
          fontFamily="sans-serif"
        >
          {nameParts[0]}
        </text>
      ) : (
        <>
          <text
            x={cx}
            y={cy - 7}
            textAnchor="middle"
            fill="rgba(255,255,255,0.85)"
            fontSize={8}
            fontWeight="600"
            fontFamily="sans-serif"
          >
            {nameParts[0]}
          </text>
          <text
            x={cx}
            y={cy + 2}
            textAnchor="middle"
            fill="rgba(255,255,255,0.85)"
            fontSize={8}
            fontWeight="600"
            fontFamily="sans-serif"
          >
            {nameParts.slice(1).join(" ")}
          </text>
        </>
      )}

      {/* AQI number — white, bold, monospace */}
      <text
        x={cx}
        y={cy + 16}
        textAnchor="middle"
        fill="#ffffff"
        fontSize={14}
        fontWeight="700"
        fontFamily="var(--font-jetbrains, monospace)"
      >
        {ward.aqi.current}
      </text>
    </g>
  );
}
