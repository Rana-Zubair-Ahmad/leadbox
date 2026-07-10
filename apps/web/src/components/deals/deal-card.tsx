"use client";

import type { DealSummary } from "@leadbox/shared";
import { DealStatus } from "@leadbox/shared";

interface DealCardProps {
  deal: DealSummary;
  onWin?: (deal: DealSummary) => void;
  onLose?: (deal: DealSummary) => void;
}

const statusLabel: Record<string, string> = {
  [DealStatus.OPEN]: "Open",
  [DealStatus.WON]: "Won",
  [DealStatus.LOST]: "Lost",
};

/** Compact deal card for Kanban columns. */
export function DealCard({ deal, onWin, onLose }: DealCardProps) {
  const isOpen = deal.status === DealStatus.OPEN;

  return (
    <div className="w-full rounded-lg border border-border bg-card p-3 text-left">
      <p className="font-medium">{deal.title}</p>
      {deal.customerName && (
        <p className="mt-0.5 text-xs text-muted-foreground">{deal.customerName}</p>
      )}
      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span>{statusLabel[deal.status] ?? deal.status}</span>
        <span className="font-medium text-foreground">
          {deal.currency} {deal.value.toLocaleString()}
        </span>
      </div>
      {isOpen && (onWin || onLose) && (
        <div className="mt-2 flex gap-2">
          {onWin && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onWin(deal);
              }}
              className="text-xs font-medium text-green-600 hover:underline"
            >
              Won
            </button>
          )}
          {onLose && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLose(deal);
              }}
              className="text-xs font-medium text-destructive hover:underline"
            >
              Lost
            </button>
          )}
        </div>
      )}
    </div>
  );
}
