"use client";

import { useOperationalStore } from "@/hooks/useOperationalState";

export function ConfirmationModal() {
  const { pendingAction, confirmDeployDrone, confirmIssueOrder, setPendingAction } =
    useOperationalStore();

  if (!pendingAction) return null;

  const isDrone = pendingAction.kind === "DEPLOY_DRONE";
  const title = isDrone ? "Deploy Drone" : "Issue Order";
  const body = isDrone
    ? `Deploy surveillance drone to ${pendingAction.ward.name}? The drone will begin aerial PM2.5 mapping immediately.`
    : `Issue mitigation order: "${pendingAction.action.label}"? This action will be logged and cannot be revoked.`;
  const confirmLabel = isDrone ? "Deploy Now" : "Issue Order";
  const confirmColor = isDrone ? "#1F6FEB" : "#388BFD";

  function handleConfirm() {
    if (pendingAction?.kind === "DEPLOY_DRONE") {
      confirmDeployDrone(pendingAction.ward.id);
    } else if (pendingAction?.kind === "ISSUE_ORDER") {
      confirmIssueOrder(pendingAction.action.id);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in"
      style={{ background: "rgba(13,17,23,0.82)", backdropFilter: "blur(4px)" }}
    >
      <div
        className="w-[360px] rounded-xl border p-6 animate-slide-up"
        style={{ background: "#161B22", borderColor: "#30363D" }}
      >
        {/* Icon */}
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center mb-4"
          style={{ background: isDrone ? "rgba(31,111,235,0.15)" : "rgba(56,139,253,0.12)" }}
        >
          <span className="text-xl">{isDrone ? "🚁" : "⚡"}</span>
        </div>

        <h2 className="text-base font-semibold mb-2" style={{ color: "#E6EDF3" }}>
          {title}
        </h2>
        <p className="text-sm leading-relaxed mb-6" style={{ color: "#8B949E" }}>
          {body}
        </p>

        <div className="flex gap-3">
          <button
            onClick={() => setPendingAction(null)}
            className="flex-1 py-2 rounded-lg text-sm font-medium transition-colors"
            style={{ background: "#21262D", color: "#8B949E", border: "1px solid #30363D" }}
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="flex-1 py-2 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90"
            style={{ background: confirmColor, color: "#fff" }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
