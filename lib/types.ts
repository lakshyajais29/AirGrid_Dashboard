export type AQICategory = "GOOD" | "MODERATE" | "UNHEALTHY" | "VERY_UNHEALTHY" | "HAZARDOUS";
export type TrendDirection = "rising" | "falling" | "stable";
export type DispersionRating = "poor" | "moderate" | "good";
export type PollutionSource = "vehicle" | "construction" | "industrial" | "stubble" | "dust";
export type IncidentStatus = "MONITORING" | "DRONE_DEPLOYED";
export type OperationalState = "AMBIENT" | "ELEVATED" | "INCIDENT";

export interface SourceBreakdown {
  vehicle: number;
  construction: number;
  industrial: number;
  stubble: number;
  dust: number;
}

export interface WardIncident {
  id: string;
  type: IncidentStatus;
  started_at: string;
  description: string;
}

export interface AIRecommendation {
  priority: number;
  type: "enforcement" | "deployment" | "advisory" | "infrastructure";
  title: string;
  action: string;
  rationale: string;
  impact: "HIGH" | "MEDIUM" | "LOW";
  timeline: "immediate" | "24h" | "1week";
}

export interface AIAdvisory {
  summary: string;
  recommendations: AIRecommendation[];
}

export interface WardData {
  id: string;
  name: string;
  zone: string;
  aqi_history: number[];
  aqi: {
    current: number;
    pm25_ugm3: number;
    pm10_ugm3: number;
    no2_ppb: number;
    o3_ppb: number;
  };
  trend: {
    direction: TrendDirection;
    rate_of_change: number;
    aqi_1h_ago: number;
    aqi_24h_avg: number;
  };
  source: {
    dominant: PollutionSource;
    breakdown: SourceBreakdown;
  };
  dispersion: {
    wind_speed_kmh: number;
    wind_direction: string;
    mixing_height_m: number;
    rating: DispersionRating;
  };
  hex: { col: number; row: number };
  incident?: WardIncident;
}

export interface MitigationAction {
  id: string;
  rank: number;
  label: string;
  description: string;
  target_zone: string;
  impact: "HIGH" | "MEDIUM" | "LOW";
  type: "enforcement" | "deployment" | "advisory" | "infrastructure";
}

export interface DashboardSnapshot {
  wards: WardData[];
  mitigation_actions: MitigationAction[];
  fetched_at: string;
}
