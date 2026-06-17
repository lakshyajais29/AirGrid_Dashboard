"use client";

import { create } from "zustand";
import type { WardData, OperationalState, MitigationAction, AIAdvisory } from "@/lib/types";

type PendingAction =
  | { kind: "DEPLOY_DRONE"; ward: WardData }
  | { kind: "ISSUE_ORDER"; action: MitigationAction };

export interface FlightGeoJSON {
  type: "FeatureCollection";
  metadata: {
    flights: number;
    total_points: number;
    avg_aqi: number;
    peak_aqi: number;
    peak_altitude: number;
    hotspot_count: number;
  };
  features: Array<{
    type: "Feature";
    geometry: { type: "Point"; coordinates: [number, number] };
    properties: {
      flight_id: number;
      millis: number;
      altitude: number;
      mq135_ppm: number;
      mq9_ppm: number;
      aqi: number;
      temperature: number;
      humidity: number;
      h3_cell: string;
      is_hotspot: boolean;
    };
  }>;
  hotspots: Array<{ lat: number; lon: number; avg_aqi: number; point_count: number }>;
}

interface OperationalStore {
  // Live ward data (from query)
  wards: WardData[];
  selectedWardId: string | null;
  operationalState: OperationalState;

  // Deployed drone ward id (null = no drone)
  droneWardId: string | null;

  // Issued mitigation orders: actionId → ISO timestamp
  issuedOrders: Record<string, string>;

  // Modal state
  pendingAction: PendingAction | null;

  // Drone flight data
  flightGeoJSON: FlightGeoJSON | null;
  mapMode: "ward" | "drone";
  selectedWardForFlight: string | null;

  // AI Advisory (latest generated)
  lastAdvisory: AIAdvisory | null;

  // Actions
  setWards: (wards: WardData[]) => void;
  selectWard: (wardId: string) => void;
  confirmDeployDrone: (wardId: string) => void;
  confirmIssueOrder: (actionId: string) => void;
  setPendingAction: (a: PendingAction | null) => void;
  setFlightGeoJSON: (data: FlightGeoJSON | null) => void;
  setMapMode: (mode: "ward" | "drone") => void;
  setSelectedWardForFlight: (wardId: string | null) => void;
  setLastAdvisory: (advisory: AIAdvisory | null) => void;
}

function computeOperationalState(wards: WardData[]): OperationalState {
  const maxAQI = Math.max(...wards.map((w) => w.aqi.current));
  if (maxAQI > 150) return "INCIDENT";
  if (maxAQI > 100) return "ELEVATED";
  return "AMBIENT";
}

export const useOperationalStore = create<OperationalStore>((set, get) => ({
  wards: [],
  selectedWardId: null,
  operationalState: "AMBIENT",
  droneWardId: null,
  issuedOrders: {},
  pendingAction: null,
  flightGeoJSON: null,
  mapMode: "ward",
  selectedWardForFlight: null,
  lastAdvisory: null,

  setWards: (wards) =>
    set({
      wards,
      operationalState: computeOperationalState(wards),
    }),

  selectWard: (wardId) => set({ selectedWardId: wardId }),

  confirmDeployDrone: (wardId) =>
    set((state) => ({
      droneWardId: wardId,
      pendingAction: null,
      wards: state.wards.map((w) =>
        w.id === wardId && w.incident
          ? { ...w, incident: { ...w.incident, type: "DRONE_DEPLOYED" } }
          : w
      ),
    })),

  confirmIssueOrder: (actionId) =>
    set((state) => ({
      issuedOrders: {
        ...state.issuedOrders,
        [actionId]: new Date().toISOString(),
      },
      pendingAction: null,
    })),

  setPendingAction: (a) => set({ pendingAction: a }),

  setFlightGeoJSON: (data) => set({ flightGeoJSON: data }),
  setMapMode: (mode) => set({ mapMode: mode }),
  setSelectedWardForFlight: (wardId) => set({ selectedWardForFlight: wardId }),
  setLastAdvisory: (advisory) => set({ lastAdvisory: advisory }),
}));
