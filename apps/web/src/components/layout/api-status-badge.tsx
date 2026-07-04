"use client";

import { useEffect, useState } from "react";
import { getHealth } from "@/lib/api/client";
import type { HealthResponse } from "@leadbox/shared";

/** Live API status badge — polls the backend health endpoint. */
export function ApiStatusBadge() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch(() => setError(true));
  }, []);

  const status = error ? "error" : (health?.status ?? "loading");

  const colors = {
    ok: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    degraded: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
    error: "bg-red-500/15 text-red-700 dark:text-red-400",
    loading: "bg-muted text-muted-foreground",
  };

  const labels = {
    ok: "API online",
    degraded: "API degraded",
    error: "API offline",
    loading: "Checking API…",
  };

  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${colors[status]}`}>
      <span
        className={`h-2 w-2 rounded-full ${
          status === "ok"
            ? "bg-emerald-500"
            : status === "degraded"
              ? "bg-amber-500"
              : status === "error"
                ? "bg-red-500"
                : "bg-muted-foreground animate-pulse"
        }`}
      />
      {labels[status]}
    </span>
  );
}
