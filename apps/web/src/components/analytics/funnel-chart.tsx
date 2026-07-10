"use client";

import { useEffect, useState } from "react";
import type { PipelineFunnel } from "@leadbox/shared";
import { getAnalyticsFunnel } from "@/lib/api/analytics";
import { useAuthStore } from "@/stores/auth-store";

/** Horizontal bar funnel showing stage distribution. */
export function FunnelChart({ entity }: { entity: "leads" | "deals" }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [funnel, setFunnel] = useState<PipelineFunnel | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getAnalyticsFunnel(accessToken, { entity })
      .then(setFunnel)
      .catch(() => setFunnel(null));
  }, [accessToken, entity]);

  const max = Math.max(...(funnel?.stages.map((s) => s.count) ?? [0]), 1);

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-lg font-semibold">
          {entity === "leads" ? "Lead" : "Deal"} Funnel
        </h3>
        <p className="text-sm text-muted-foreground">
          {funnel?.pipelineName ?? "…"} · {funnel?.total ?? "—"} total
        </p>
      </div>
      <div className="mt-6 space-y-3">
        {(funnel?.stages ?? []).map((stage) => (
          <div key={stage.stageId}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="font-medium">{stage.stageName}</span>
              <span className="text-muted-foreground">
                {stage.count}
                {stage.value > 0 ? ` · $${stage.value.toLocaleString()}` : ""}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max((stage.count / max) * 100, stage.count > 0 ? 4 : 0)}%`,
                  backgroundColor: stage.color ?? "hsl(var(--primary))",
                }}
              />
            </div>
          </div>
        ))}
        {!funnel && (
          <p className="text-sm text-muted-foreground">Loading funnel…</p>
        )}
        {funnel && funnel.stages.every((s) => s.count === 0) && (
          <p className="text-sm text-muted-foreground">No {entity} in this pipeline yet.</p>
        )}
      </div>
    </div>
  );
}
