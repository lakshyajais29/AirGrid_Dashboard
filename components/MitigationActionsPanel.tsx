"use client";

import { useOperationalStore } from "@/hooks/useOperationalState";
import type { MitigationAction } from "@/lib/types";

const TYPE_META: Record<string, { color: string; icon: string }> = {
  enforcement: { color: "#E53935", icon: "⚖" },
  deployment: { color: "#1F6FEB", icon: "📡" },
  advisory: { color: "#FFB300", icon: "📢" },
  infrastructure: { color: "#4CAF50", icon: "🛣" },
};

const IMPACT_COLOR: Record<string, string> = {
  HIGH: "#E53935",
  MEDIUM: "#FFB300",
  LOW: "#4CAF50",
};

interface Props {
  actions: MitigationAction[];
}

export function MitigationActionsPanel({ actions }: Props) {
  const { issuedOrders, setPendingAction } = useOperationalStore();

  return (
    <div
      className="flex flex-col flex-1 overflow-hidden"
      style={{ background: "#0D1117" }}
    >
      <div
        className="px-3 pt-2.5 pb-2 border-b flex items-center justify-between shrink-0"
        style={{ borderColor: "#21262D" }}
      >
        <span className="text-[9px] font-semibold tracking-widest uppercase" style={{ color: "#484F58" }}>
          Mitigation Actions
        </span>
        <span className="text-[9px]" style={{ color: "#484F58" }}>Ranked by impact</span>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin px-2 py-2 flex flex-col gap-2">
        {actions.map((action) => {
          const issued = !!issuedOrders[action.id];
          const issuedAt = issuedOrders[action.id];
          const meta = TYPE_META[action.type];

          return (
            <div
              key={action.id}
              className="rounded-lg p-2.5 border"
              style={{
                background: "#161B22",
                borderColor: issued ? "rgba(56,139,253,0.2)" : "#21262D",
                opacity: issued ? 0.75 : 1,
              }}
            >
              {/* Rank + type + impact */}
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-4 h-4 rounded flex items-center justify-center font-mono text-[9px] font-bold"
                    style={{ background: "#21262D", color: "#8B949E" }}
                  >
                    {action.rank}
                  </span>
                  <span className="text-sm">{meta.icon}</span>
                  <span className="text-[8px] font-semibold tracking-wider uppercase" style={{ color: meta.color }}>
                    {action.type}
                  </span>
                </div>
                <span
                  className="text-[8px] font-semibold px-1 py-0.5 rounded"
                  style={{ background: `${IMPACT_COLOR[action.impact]}18`, color: IMPACT_COLOR[action.impact] }}
                >
                  {action.impact}
                </span>
              </div>

              <p className="text-[10px] font-semibold mb-0.5" style={{ color: "#E6EDF3" }}>{action.label}</p>
              <p className="text-[9px] leading-relaxed mb-2" style={{ color: "#8B949E" }}>{action.description}</p>

              <div className="flex items-center justify-between">
                <span className="text-[9px]" style={{ color: "#484F58" }}>{action.target_zone}</span>

                {issued ? (
                  <span className="font-mono text-[9px]" style={{ color: "#388BFD" }}>
                    ISSUED · {new Date(issuedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}
                  </span>
                ) : (
                  <button
                    onClick={() => setPendingAction({ kind: "ISSUE_ORDER", action })}
                    className="text-[9px] font-semibold px-2 py-1 rounded-md transition-opacity hover:opacity-80"
                    style={{
                      background: "rgba(56,139,253,0.12)",
                      color: "#388BFD",
                      border: "1px solid rgba(56,139,253,0.25)",
                    }}
                  >
                    Issue Order
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
