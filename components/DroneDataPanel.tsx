"use client";

import { useRef, useState } from "react";
import { useOperationalStore, type FlightGeoJSON } from "@/hooks/useOperationalState";

type UploadState = "idle" | "uploading" | "success" | "error";

interface ParseResult {
  flights: number;
  total_points: number;
  hotspot_count: number;
  avg_aqi: number;
  peak_aqi: number;
  peak_altitude?: number;
}

export function DroneDataPanel() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);

  const {
    wards, selectedWardForFlight, setSelectedWardForFlight,
    setFlightGeoJSON, mapMode, setMapMode,
  } = useOperationalStore();

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadState("uploading");
    setErrorMsg("");
    setParseResult(null);

    const form = new FormData();
    form.append("file", file);

    try {
      const res = await fetch("/api/parse-flight", { method: "POST", body: form });
      const json = await res.json() as { geojson?: FlightGeoJSON; summary?: ParseResult; error?: string; details?: string };

      if (!res.ok || json.error) {
        throw new Error(json.error ?? `HTTP ${res.status}`);
      }

      if (json.geojson) {
        setFlightGeoJSON(json.geojson);
      }

      const meta = json.geojson?.metadata;
      const summ = json.summary;
      setParseResult({
        flights: meta?.flights ?? summ?.flights ?? 0,
        total_points: meta?.total_points ?? summ?.total_points ?? 0,
        hotspot_count: meta?.hotspot_count ?? summ?.hotspot_count ?? 0,
        avg_aqi: meta?.avg_aqi ?? summ?.avg_aqi ?? 0,
        peak_aqi: meta?.peak_aqi ?? summ?.peak_aqi ?? 0,
        peak_altitude: meta?.peak_altitude ?? 0,
      });
      setUploadState("success");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unknown error");
      setUploadState("error");
    }

    // Reset input so same file can be re-uploaded
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div
      className="flex flex-col border-b overflow-y-auto scrollbar-thin"
      style={{ background: "#0D1117", borderColor: "#21262D", maxHeight: 230 }}
    >
      {/* Header */}
      <div className="panel-header">
        <span>Drone Flight Data</span>
        <span style={{ fontSize: 14 }}>🚁</span>
      </div>

      <div style={{ padding: "12px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
        {/* Ward selector */}
        <div className="flex flex-col gap-1">
          <label style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.07em", color: "#484F58" }}>
            Assign to Ward
          </label>
          <select
            className="w-full rounded-md px-2 py-1.5"
            style={{
              fontSize: 11,
              background: "#161B22",
              border: "1px solid #30363D",
              color: "#8B949E",
              outline: "none",
            }}
            value={selectedWardForFlight ?? ""}
            onChange={(e) => setSelectedWardForFlight(e.target.value || null)}
          >
            <option value="">— Select ward —</option>
            {[...wards]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
          </select>
        </div>

        {/* File input */}
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadState === "uploading"}
            className="w-full rounded-md font-semibold transition-opacity hover:opacity-80 disabled:opacity-50"
            style={{
              height: 36,
              fontSize: 12,
              background: "rgba(31,111,235,0.12)",
              border: "1px solid rgba(31,111,235,0.3)",
              color: "#388BFD",
              cursor: "pointer",
            }}
          >
            {uploadState === "uploading" ? (
              <span className="flex items-center justify-center gap-1.5">
                <span
                  className="w-3 h-3 rounded-full border border-t-transparent animate-spin"
                  style={{ borderColor: "#388BFD", borderTopColor: "transparent" }}
                />
                Parsing…
              </span>
            ) : (
              "↑ Upload Flight CSV"
            )}
          </button>
        </div>

        {/* Error state */}
        {uploadState === "error" && (
          <p style={{ fontSize: 10, lineHeight: 1.5, color: "#E53935" }}>
            {errorMsg}
          </p>
        )}

        {/* Success state */}
        {uploadState === "success" && parseResult && (
          <>
            <p style={{ fontSize: 11, color: "#4CAF50" }}>
              ✓ Loaded: {parseResult.flights} session{parseResult.flights !== 1 ? "s" : ""} · {parseResult.total_points} pts
            </p>

            {/* Metric cards */}
            <div className="grid grid-cols-2 gap-1.5">
              <MetricCard label="Avg AQI" value={parseResult.avg_aqi.toFixed(1)} color={aqiColor(parseResult.avg_aqi)} />
              <MetricCard label="Peak AQI" value={String(parseResult.peak_aqi)} color={aqiColor(parseResult.peak_aqi)} />
              <MetricCard label="Peak Alt (m)" value={(parseResult.peak_altitude ?? 0).toFixed(1)} color="#8B949E" />
              <MetricCard label="Hotspots" value={String(parseResult.hotspot_count)} color={parseResult.hotspot_count > 0 ? "#E53935" : "#4CAF50"} />
            </div>

            {/* Map toggle */}
            <button
              onClick={() => setMapMode(mapMode === "drone" ? "ward" : "drone")}
              className="w-full py-2 rounded-md font-semibold transition-opacity hover:opacity-80"
              style={{
                fontSize: 11,
                background: mapMode === "drone" ? "rgba(229,57,53,0.12)" : "rgba(56,139,253,0.12)",
                border: `1px solid ${mapMode === "drone" ? "rgba(229,57,53,0.3)" : "rgba(56,139,253,0.3)"}`,
                color: mapMode === "drone" ? "#E53935" : "#388BFD",
              }}
            >
              {mapMode === "drone" ? "← Back to Ward Grid" : "View on Map →"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function MetricCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div
      className="flex flex-col items-center rounded-lg"
      style={{ background: "#161B22", border: "1px solid #21262D", padding: "8px 6px" }}
    >
      <span style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 3, color: "#484F58" }}>{label}</span>
      <span className="mono" style={{ fontSize: 14, fontWeight: 700, color }}>{value}</span>
    </div>
  );
}

function aqiColor(aqi: number): string {
  if (aqi <= 50) return "#4CAF50";
  if (aqi <= 100) return "#FFB300";
  if (aqi <= 150) return "#FF6D00";
  if (aqi <= 200) return "#E53935";
  return "#C62828";
}
