"use client";

import { useState } from "react";
import { useOperationalStore, type FlightGeoJSON } from "@/hooks/useOperationalState";
import type { WardData } from "@/lib/types";

function elapsedLabel(isoStr: string): string {
  const mins = Math.round((Date.now() - new Date(isoStr).getTime()) / 60_000);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m ago`;
}

export function ActiveIncidentsPanel() {
  const { wards, setPendingAction, flightGeoJSON } = useOperationalStore();
  const incidentWards = wards.filter((w) => w.incident);

  return (
    <div
      className="flex flex-col border-b"
      style={{ background: "#0D1117", borderColor: "#21262D" }}
    >
      {flightGeoJSON && <FlightSummarySection geojson={flightGeoJSON} />}

      <div className="panel-header">
        <span>Active Incidents</span>
        {incidentWards.length > 0 && (
          <span
            className="mono"
            style={{
              fontSize: 8,
              fontWeight: 600,
              padding: "1px 6px",
              borderRadius: 2,
              background: "#3d1a1a",
              color: "#F85149",
            }}
          >
            {incidentWards.length}
          </span>
        )}
      </div>

      <div style={{ padding: "12px 18px", display: "flex", flexDirection: "column", gap: 0 }}>
        {incidentWards.length === 0 ? (
          <p style={{ fontSize: 11, color: "#484F58", textAlign: "center", padding: "12px 0" }}>
            No active incidents
          </p>
        ) : (
          incidentWards.map((ward) => (
            <IncidentCard
              key={ward.id}
              ward={ward}
              onDeploy={() => setPendingAction({ kind: "DEPLOY_DRONE", ward })}
            />
          ))
        )}
      </div>
    </div>
  );
}

function FlightSummarySection({ geojson }: { geojson: FlightGeoJSON }) {
  const [openFlight, setOpenFlight] = useState<number | null>(null);
  const meta = geojson.metadata;

  const byFlight = geojson.features.reduce<Record<number, typeof geojson.features>>((acc, f) => {
    const fid = f.properties.flight_id;
    if (!acc[fid]) acc[fid] = [];
    acc[fid].push(f);
    return acc;
  }, {});

  return (
    <div className="border-b" style={{ borderColor: "#21262D" }}>
      <div className="panel-header" style={{ color: "#388BFD" }}>
        <span>Drone Flights</span>
        <span className="mono" style={{ color: "#484F58", fontSize: 10 }}>
          {meta.flights} flight{meta.flights !== 1 ? "s" : ""}
        </span>
      </div>

      <div style={{ padding: "6px 10px", display: "flex", flexDirection: "column", gap: 5 }}>
        {Object.entries(byFlight).map(([fidStr, features]) => {
          const fid     = Number(fidStr);
          const aqis    = features.map((f) => f.properties.aqi);
          const avgAQI  = (aqis.reduce((a, b) => a + b, 0) / aqis.length).toFixed(1);
          const peakAQI = Math.max(...aqis);
          const isOpen  = openFlight === fid;

          const maxMQ9   = Math.max(...features.map((f) => f.properties.mq9_ppm));
          const maxMQ135 = Math.max(...features.map((f) => f.properties.mq135_ppm));
          const peakLabel = maxMQ9 >= maxMQ135
            ? `CO ${maxMQ9.toFixed(2)} ppm`
            : `MQ135 ${maxMQ135.toFixed(4)}`;

          const lats    = features.map((f) => f.geometry.coordinates[1]);
          const lons    = features.map((f) => f.geometry.coordinates[0]);
          const latDiff = (Math.max(...lats) - Math.min(...lats)) * 111_111;
          const lonDiff = (Math.max(...lons) - Math.min(...lons)) * 111_111 * Math.cos(lats[0] * Math.PI / 180);
          const areaSqm = Math.round(latDiff * lonDiff);

          return (
            <div key={fid}>
              <button
                onClick={() => setOpenFlight(isOpen ? null : fid)}
                style={{
                  width: "100%",
                  textAlign: "left",
                  padding: "5px 9px",
                  borderRadius: 4,
                  fontSize: 10,
                  background: "#161B22",
                  border: "1px solid #21262D",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span style={{ color: "#E6EDF3" }}>
                  Flight {fid} · {features.length} pts · Avg {avgAQI} · Peak {peakAQI}
                </span>
                <span style={{ color: "#484F58", fontSize: 9 }}>{isOpen ? "▲" : "▼"}</span>
              </button>
              {isOpen && (
                <div
                  style={{
                    padding: "4px 9px 5px",
                    fontSize: 10,
                    color: "#8B949E",
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                  }}
                >
                  <span>Peak: {peakLabel}</span>
                  <span>Coverage: ~{areaSqm.toLocaleString()} m²</span>
                  <span>Hotspots: {meta.hotspot_count}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function IncidentCard({ ward, onDeploy }: { ward: WardData; onDeploy: () => void }) {
  const incident        = ward.incident!;
  const isDroneDeployed = incident.type === "DRONE_DEPLOYED";

  return (
    <div
      style={{
        borderRadius: 7,
        padding: "12px 14px",
        marginBottom: 10,
        border: `1px solid ${isDroneDeployed ? "rgba(31,111,235,0.28)" : "rgba(229,57,53,0.20)"}`,
        background: "#161B22",
      }}
    >
      {/* Line 1: status badge + ward name + AQI */}
      <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 6 }}>
        <span
          style={{
            fontSize: 7,
            fontWeight: 600,
            padding: "1px 5px",
            borderRadius: 2,
            letterSpacing: "0.05em",
            background: isDroneDeployed ? "#1c2d40" : "#2d2500",
            color: isDroneDeployed ? "#58a6ff" : "#D29922",
            flexShrink: 0,
            textTransform: "uppercase",
          }}
        >
          {isDroneDeployed ? "Drone" : "Monitoring"}
        </span>
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: "#E6EDF3",
            flex: 1,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {ward.name}
        </span>
        <span className="mono" style={{ fontSize: 10, color: "#484F58", flexShrink: 0 }}>
          AQI {ward.aqi.current}
        </span>
      </div>

      {/* Line 2: description + elapsed + deploy */}
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span
          style={{
            fontSize: 11,
            lineHeight: 1.5,
            color: "#8B949E",
            flex: 1,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {incident.description}
        </span>
        <span className="mono" style={{ fontSize: 10, color: "#484F58", flexShrink: 0 }}>
          {elapsedLabel(incident.started_at)}
        </span>
        {!isDroneDeployed ? (
          <button
            onClick={onDeploy}
            style={{
              height: 28,
              fontSize: 11,
              fontWeight: 600,
              padding: "0 12px",
              borderRadius: 4,
              background: "rgba(31,111,235,0.15)",
              color: "#388BFD",
              border: "1px solid rgba(31,111,235,0.28)",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            Deploy
          </button>
        ) : (
          <span style={{ fontSize: 10, color: "#388BFD", flexShrink: 0 }}>
            <span className="animate-blink">✈</span> Active
          </span>
        )}
      </div>
    </div>
  );
}
