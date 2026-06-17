"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchDashboardSnapshot } from "@/lib/dashboard-client";
import type { DashboardSnapshot } from "@/lib/types";

export function useDashboardData() {
  return useQuery<DashboardSnapshot>({
    queryKey: ["dashboard-snapshot"],
    queryFn: fetchDashboardSnapshot,
    staleTime: 25_000,
    refetchInterval: 30_000,
    gcTime: 5 * 60 * 1000,
  });
}
