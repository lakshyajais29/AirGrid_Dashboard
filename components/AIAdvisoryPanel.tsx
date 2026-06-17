"use client";

import { useState } from "react";
import { useOperationalStore } from "@/hooks/useOperationalState";
import type { AIAdvisory, AIRecommendation } from "@/lib/types";

type Recommendation = AIRecommendation;

const TYPE_META: Record<string, { color: string; icon: string }> = {
  enforcement:    { color: "#E53935", icon: "⚖" },
  deployment:     { color: "#1F6FEB", icon: "📡" },
  advisory:       { color: "#FFB300", icon: "📢" },
  infrastructure: { color: "#4CAF50", icon: "🛣" },
};

const IMPACT_COLOR: Record<string, string> = {
  HIGH:   "#E53935",
  MEDIUM: "#FFB300",
  LOW:    "#4CAF50",
};

const TIMELINE_LABEL: Record<string, string> = {
  immediate: "Now",
  "24h":     "24h",
  "1week":   "1 wk",
};

export function AIAdvisoryPanel() {
  const { wards, selectedWardId, flightGeoJSON, setLastAdvisory } = useOperationalStore();
  const [advisory, setAdvisory]       = useState<AIAdvisory | null>(null);
  const [advisoryWardId, setAdvisoryWardId] = useState<string | null>(null);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState("");
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null);

  const selectedWard = wards.find((w) => w.id === selectedWardId) ?? null;
  const advisoryStale = advisoryWardId !== selectedWardId;

  async function generate() {
    if (!selectedWard) return;
    setLoading(true);
    setError("");

    const cityAvgAqi = wards.length
      ? Math.round(wards.reduce((s, w) => s + w.aqi.current, 0) / wards.length)
      : 0;

    const topSource = Object.entries(selectedWard.source.breakdown)
      .sort(([, a], [, b]) => b - a)
      .map(([k, v]) => `${k}: ${v}%`)
      .join(", ");

    const flightSummary = flightGeoJSON
      ? {
          avg_aqi:       flightGeoJSON.metadata.avg_aqi,
          peak_aqi:      flightGeoJSON.metadata.peak_aqi,
          hotspot_count: flightGeoJSON.metadata.hotspot_count,
        }
      : undefined;

    const wardPayload = {
      name:            selectedWard.name,
      zone:            selectedWard.zone,
      aqi:             selectedWard.aqi.current,
      pm25:            selectedWard.aqi.pm25_ugm3,
      pm10:            selectedWard.aqi.pm10_ugm3,
      no2:             selectedWard.aqi.no2_ppb,
      trend:           selectedWard.trend.direction,
      rateOfChange:    selectedWard.trend.rate_of_change,
      aqi24hAvg:       selectedWard.trend.aqi_24h_avg,
      aqi1hAgo:        selectedWard.trend.aqi_1h_ago,
      dominantSource:  selectedWard.source.dominant,
      sourceBreakdown: topSource,
      dispersionRating: selectedWard.dispersion.rating,
      wind:            `${selectedWard.dispersion.wind_direction} ${selectedWard.dispersion.wind_speed_kmh} km/h`,
      mixingHeight:    selectedWard.dispersion.mixing_height_m,
      hasIncident:     !!selectedWard.incident,
      incidentDesc:    selectedWard.incident?.description,
    };

    try {
      const res = await fetch("/api/ai-advisory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ward: wardPayload, cityAvgAqi, flightSummary }),
      });
      const data = await res.json() as AIAdvisory & { error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? `HTTP ${res.status}`);
      setAdvisory(data);
      setAdvisoryWardId(selectedWardId);
      setLastAdvisory(data);
      setGeneratedAt(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col" style={{ background: "#0D1117", minHeight: 260 }}>
      {/* Header */}
      <div className="panel-header">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0">Advisory</span>
          {selectedWard && (
            <span
              style={{
                fontSize: 10,
                padding: "1px 6px",
                borderRadius: 4,
                fontWeight: 500,
                textTransform: "none",
                letterSpacing: 0,
                background: "#161B22",
                color: "#8B949E",
                border: "1px solid #21262D",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {selectedWard.name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {generatedAt && !loading && !advisoryStale && (
            <span className="mono" style={{ fontSize: 9, color: "#30363D" }}>
              {generatedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}
            </span>
          )}
          <span
            style={{
              fontSize: 9,
              padding: "1px 5px",
              borderRadius: 3,
              fontWeight: 600,
              textTransform: "none",
              letterSpacing: 0,
              background: "rgba(56,139,253,0.10)",
              color: "#388BFD",
              border: "1px solid rgba(56,139,253,0.20)",
            }}
          >
            Mistral
          </span>
        </div>
      </div>

      <div className="overflow-y-auto scrollbar-thin flex flex-col gap-3" style={{ padding: "12px 18px" }}>
        {/* No ward selected */}
        {!selectedWard && (
          <div className="flex flex-col items-center justify-center gap-2 py-6 text-center px-3">
            <p style={{ fontSize: 11, color: "#484F58" }}>
              Select a ward from the list to get an AI advisory specific to that area.
            </p>
          </div>
        )}

        {/* Ward selected but no advisory yet */}
        {selectedWard && !advisory && !loading && !error && (
          <div className="flex flex-col items-center justify-center gap-3 py-5">
            <div className="text-center px-2">
              <p style={{ fontSize: 11, lineHeight: 1.6, color: "#484F58" }}>
                Analyse AQI, sources, dispersion & drone data for{" "}
                <span style={{ color: "#8B949E" }}>{selectedWard.name}</span> and get ranked actions.
              </p>
            </div>
            <button
              onClick={generate}
              style={{
                width: "100%",
                height: 36,
                borderRadius: 6,
                fontSize: 12,
                fontWeight: 600,
                background: "rgba(56,139,253,0.15)",
                border: "1px solid rgba(56,139,253,0.3)",
                color: "#388BFD",
                cursor: "pointer",
              }}
            >
              ✦ Get Advisory
            </button>
          </div>
        )}

        {/* Ward changed — stale advisory */}
        {selectedWard && advisory && advisoryStale && !loading && (
          <div
            style={{
              padding: "8px 10px",
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "#161B22",
              border: "1px solid #21262D",
            }}
          >
            <span style={{ fontSize: 11, color: "#484F58" }}>Advisory is for a different ward</span>
            <button
              onClick={generate}
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: "3px 9px",
                borderRadius: 4,
                background: "rgba(56,139,253,0.15)",
                color: "#388BFD",
                border: "1px solid rgba(56,139,253,0.3)",
                cursor: "pointer",
              }}
            >
              Refresh
            </button>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center gap-3 py-6">
            <div
              className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: "#388BFD", borderTopColor: "transparent" }}
            />
            <p style={{ fontSize: 11, color: "#484F58" }}>Analysing {selectedWard?.name}…</p>
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div
            style={{
              padding: "10px 12px",
              borderRadius: 6,
              textAlign: "center",
              background: "rgba(229,57,53,0.06)",
              border: "1px solid rgba(229,57,53,0.2)",
            }}
          >
            <p style={{ fontSize: 11, marginBottom: 8, lineHeight: 1.5, color: "#E53935" }}>{error}</p>
            <button onClick={generate} style={{ fontSize: 11, fontWeight: 600, color: "#388BFD", cursor: "pointer" }}>
              ↺ Retry
            </button>
          </div>
        )}

        {/* Results */}
        {advisory && !advisoryStale && !loading && (
          <>
            {/* Summary */}
            <div
              className="animate-slide-up"
              style={{
                padding: "8px 10px",
                borderRadius: 6,
                fontSize: 11,
                lineHeight: 1.55,
                background: "#161B22",
                border: "1px solid #21262D",
                color: "#8B949E",
              }}
            >
              {advisory.summary}
            </div>

            {/* Recommendation cards */}
            {advisory.recommendations.map((rec: Recommendation) => {
              const meta = TYPE_META[rec.type] ?? { color: "#8B949E", icon: "•" };
              return (
                <div
                  key={rec.priority}
                  className="animate-slide-up"
                  style={{
                    borderRadius: 6,
                    padding: "9px 10px",
                    border: "1px solid #21262D",
                    background: "#161B22",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span
                        className="mono"
                        style={{
                          width: 16,
                          height: 16,
                          borderRadius: 3,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 10,
                          fontWeight: 700,
                          background: "#21262D",
                          color: "#8B949E",
                          flexShrink: 0,
                        }}
                      >
                        {rec.priority}
                      </span>
                      <span style={{ fontSize: 13, lineHeight: 1 }}>{meta.icon}</span>
                      <span
                        style={{
                          fontSize: 9,
                          fontWeight: 700,
                          letterSpacing: "0.06em",
                          textTransform: "uppercase",
                          color: meta.color,
                        }}
                      >
                        {rec.type}
                      </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <span
                        style={{
                          fontSize: 9,
                          fontWeight: 700,
                          padding: "1px 6px",
                          borderRadius: 3,
                          background: `${IMPACT_COLOR[rec.impact]}18`,
                          color: IMPACT_COLOR[rec.impact],
                        }}
                      >
                        {rec.impact}
                      </span>
                      <span
                        className="mono"
                        style={{
                          fontSize: 9,
                          padding: "1px 6px",
                          borderRadius: 3,
                          background: "#21262D",
                          color: "#484F58",
                        }}
                      >
                        {TIMELINE_LABEL[rec.timeline] ?? rec.timeline}
                      </span>
                    </div>
                  </div>

                  <p style={{ fontSize: 11, fontWeight: 600, marginBottom: 3, color: "#E6EDF3" }}>{rec.title}</p>
                  <p style={{ fontSize: 10, lineHeight: 1.5, marginBottom: 5, color: "#8B949E" }}>{rec.action}</p>
                  <p
                    style={{
                      fontSize: 9,
                      lineHeight: 1.5,
                      paddingTop: 5,
                      borderTop: "1px solid #21262D",
                      color: "#484F58",
                    }}
                  >
                    {rec.rationale}
                  </p>
                </div>
              );
            })}

            {/* Refresh */}
            <button
              onClick={generate}
              style={{
                width: "100%",
                padding: "6px",
                borderRadius: 5,
                fontSize: 11,
                fontWeight: 600,
                color: "#484F58",
                border: "1px solid #21262D",
                cursor: "pointer",
                marginTop: 2,
              }}
            >
              ↺ Refresh
            </button>
          </>
        )}
      </div>
    </div>
  );
}
