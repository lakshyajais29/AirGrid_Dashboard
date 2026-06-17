import type { DashboardSnapshot } from "./types";
import { MOCK_WARDS, MOCK_MITIGATION_ACTIONS } from "./mock-data";

// Flip to false + set NEXT_PUBLIC_STITCH_ENDPOINT to connect real sensors
const MOCK_MODE = true;

// Module-level AQI drift state — simulates live sensor feed
let _driftedWards = MOCK_WARDS.map((w) => ({ ...w, aqi: { ...w.aqi } }));
let _lastDrift = 0;

function applyDrift() {
  const now = Date.now();
  if (now - _lastDrift < 28_000) return; // drift every ~30s
  _lastDrift = now;
  _driftedWards = _driftedWards.map((ward) => {
    const delta = (Math.random() * 10 - 5); // ±5
    const next = Math.max(10, Math.round(ward.aqi.current + delta));
    return {
      ...ward,
      aqi: {
        ...ward.aqi,
        current: next,
        pm25_ugm3: parseFloat((ward.aqi.pm25_ugm3 + delta * 0.62).toFixed(1)),
        pm10_ugm3: parseFloat((ward.aqi.pm10_ugm3 + delta * 0.88).toFixed(1)),
      },
      trend: {
        ...ward.trend,
        direction: delta > 1 ? "rising" : delta < -1 ? "falling" : "stable",
        rate_of_change: Math.round(delta),
      },
    };
  });
}

export async function fetchDashboardSnapshot(): Promise<DashboardSnapshot> {
  if (MOCK_MODE) {
    await new Promise((r) => setTimeout(r, 120)); // simulate ~120ms latency
    applyDrift();
    return {
      wards: [..._driftedWards],
      mitigation_actions: MOCK_MITIGATION_ACTIONS,
      fetched_at: new Date().toISOString(),
    };
  }

  const endpoint = process.env.NEXT_PUBLIC_STITCH_ENDPOINT ?? "";
  const res = await fetch(`${endpoint}/api/dashboard/snapshot`, {
    headers: { "x-api-key": process.env.NEXT_PUBLIC_STITCH_API_KEY ?? "" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Stitch fetch failed: ${res.status}`);
  return res.json() as Promise<DashboardSnapshot>;
}
