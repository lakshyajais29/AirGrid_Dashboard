"use client";

import { useEffect, useRef, useState } from "react";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useOperationalStore } from "@/hooks/useOperationalState";
import type { OperationalState } from "@/lib/types";
import { TopBar } from "./TopBar";
import { BottomBar } from "./BottomBar";
import { WardListPanel } from "./WardListPanel";
import { CityMapPanel } from "./CityMapPanel";
import { WardDetailStrip } from "./WardDetailStrip";
import { SourceAttributionPanel } from "./SourceAttributionPanel";
import { ActiveIncidentsPanel } from "./ActiveIncidentsPanel";
import { MitigationActionsPanel } from "./MitigationActionsPanel";
import { AIAdvisoryPanel } from "./AIAdvisoryPanel";
import { DroneDataPanel } from "./DroneDataPanel";
import { ConfirmationModal } from "./ConfirmationModal";
import type { MitigationAction } from "@/lib/types";

export function GovDashboard() {
  const { data, isLoading, isError, dataUpdatedAt } = useDashboardData();
  const { setWards, selectedWardId, selectWard, wards, operationalState } = useOperationalStore();

  const [dataAge, setDataAge] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mitigationActions, setMitigationActions] = useState<MitigationAction[]>([]);
  const ageTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prevStateRef = useRef<OperationalState>("AMBIENT");

  // Sync fresh data into the store
  useEffect(() => {
    if (!data) return;
    setWards(data.wards);
    setMitigationActions(data.mitigation_actions);

    // Auto-select worst ward on first load
    if (!selectedWardId && data.wards.length > 0) {
      const worst = [...data.wards].sort((a, b) => b.aqi.current - a.aqi.current)[0];
      selectWard(worst.id);
    }
  }, [data, setWards, selectedWardId, selectWard]);

  // INCIDENT audio alert
  useEffect(() => {
    if (operationalState === "INCIDENT" && prevStateRef.current !== "INCIDENT") {
      playIncidentAlert();
    }
    prevStateRef.current = operationalState;
  }, [operationalState]);

  // Tick data age counter every second
  useEffect(() => {
    if (ageTimerRef.current) clearInterval(ageTimerRef.current);
    ageTimerRef.current = setInterval(() => {
      setDataAge(Math.floor((Date.now() - dataUpdatedAt) / 1000));
    }, 1000);
    return () => {
      if (ageTimerRef.current) clearInterval(ageTimerRef.current);
    };
  }, [dataUpdatedAt]);

  function playIncidentAlert() {
    try {
      const ctx = new AudioContext();
      [0, 0.32, 0.64].forEach((t) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 880;
        osc.type = "sine";
        gain.gain.setValueAtTime(0.28, ctx.currentTime + t);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.28);
        osc.start(ctx.currentTime + t);
        osc.stop(ctx.currentTime + t + 0.3);
      });
    } catch { /* AudioContext not available */ }
  }

  if (isLoading && wards.length === 0) {
    return <LoadingScreen />;
  }

  if (isError && wards.length === 0) {
    return <ErrorScreen />;
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        overflow: "hidden",
        background: "#0D1117",
      }}
    >
      {/* ── TOP BAR ── fixed 44px ── */}
      <div style={{ flex: "0 0 44px", height: "44px", overflow: "hidden" }}>
        <TopBar
          dataAge={dataAge}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((o) => !o)}
        />
      </div>

      {/* ── MAIN ROW ── fills all remaining space ── */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", overflow: "hidden" }}>

        {/* LEFT — ward list (component owns its border-right) */}
        <div
          style={{
            flex: "0 0 248px",
            height: "100%",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <WardListPanel />
        </div>

        {/* CENTER — map, border-right separates from right panel */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            height: "100%",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            borderRight: "1px solid #21262D",
          }}
        >
          <CityMapPanel />
        </div>

        {/* RIGHT — collapsible sidebar with smooth width animation */}
        <div
          style={{
            flexShrink: 0,
            width: sidebarOpen ? 340 : 0,
            overflow: "hidden",
            height: "100%",
            transition: "width 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
          }}
        >
          {/* Inner wrapper always 340px so content doesn't squish during animation */}
          <div
            className="scrollbar-thin"
            style={{
              width: 340,
              height: "100%",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              borderLeft: "1px solid #21262D",
            }}
          >
            <div style={{ flexShrink: 0 }}><WardDetailStrip /></div>
            <div style={{ flexShrink: 0 }}><DroneDataPanel /></div>
            <div style={{ flexShrink: 0 }}><SourceAttributionPanel /></div>
            <div style={{ flexShrink: 0 }}><ActiveIncidentsPanel /></div>
            <div style={{ flexShrink: 0, minHeight: 240 }}><AIAdvisoryPanel /></div>
          </div>
        </div>

      </div>

      {/* ── BOTTOM BAR ── fixed 28px ── */}
      <div style={{ flex: "0 0 28px", height: "28px", overflow: "hidden" }}>
        <BottomBar />
      </div>

      {/* Confirmation modal overlay */}
      <ConfirmationModal />
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="w-screen h-screen flex flex-col items-center justify-center" style={{ background: "#0D1117" }}>
      <div
        className="w-8 h-8 rounded border-2 border-t-transparent animate-spin mb-4"
        style={{ borderColor: "#1F6FEB", borderTopColor: "transparent" }}
      />
      <p className="text-sm" style={{ color: "#484F58" }}>Loading sensor data…</p>
    </div>
  );
}

function ErrorScreen() {
  return (
    <div className="w-screen h-screen flex flex-col items-center justify-center" style={{ background: "#0D1117" }}>
      <p className="text-sm mb-2" style={{ color: "#E53935" }}>Failed to load dashboard</p>
      <p className="text-xs" style={{ color: "#484F58" }}>Check sensor connection</p>
    </div>
  );
}
