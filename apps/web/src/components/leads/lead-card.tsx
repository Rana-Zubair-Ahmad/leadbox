"use client";

import type { LeadSummary } from "@leadbox/shared";

interface LeadCardProps {
  lead: LeadSummary;
  onClick?: () => void;
}

/** Compact lead card for Kanban columns. */
export function LeadCard({ lead, onClick }: LeadCardProps) {
  const priorityColors: Record<string, string> = {
    urgent: "border-l-red-500",
    high: "border-l-orange-500",
    medium: "border-l-blue-500",
    low: "border-l-gray-400",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-lg border border-border border-l-4 bg-card p-3 text-left transition-colors hover:bg-accent/50 ${priorityColors[lead.priority] ?? "border-l-gray-400"}`}
    >
      <p className="font-medium">
        {lead.firstName} {lead.lastName}
      </p>
      {lead.company && <p className="mt-0.5 text-xs text-muted-foreground">{lead.company}</p>}
      {lead.phone && <p className="mt-1 text-xs text-muted-foreground">{lead.phone}</p>}
      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span className="capitalize">{lead.priority}</span>
        {lead.value != null && (
          <span>
            {lead.currency} {lead.value.toLocaleString()}
          </span>
        )}
      </div>
    </button>
  );
}
