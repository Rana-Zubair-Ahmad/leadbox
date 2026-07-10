"use client";

import type { LeadSummary } from "@leadbox/shared";

interface LeadCardProps {
  lead: LeadSummary;
  onClick?: () => void;
  onConvert?: (lead: LeadSummary) => void;
}

/** Compact lead card for Kanban columns. */
export function LeadCard({ lead, onClick, onConvert }: LeadCardProps) {
  const priorityColors: Record<string, string> = {
    urgent: "border-l-red-500",
    high: "border-l-orange-500",
    medium: "border-l-blue-500",
    low: "border-l-gray-400",
  };

  const converted = Boolean(lead.convertedCustomerId);

  return (
    <div
      className={`w-full rounded-lg border border-border border-l-4 bg-card p-3 text-left ${priorityColors[lead.priority] ?? "border-l-gray-400"}`}
    >
      <button type="button" onClick={onClick} className="w-full text-left">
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
      {converted ? (
        <p className="mt-2 text-xs text-primary">Converted</p>
      ) : onConvert ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onConvert(lead);
          }}
          className="mt-2 text-xs font-medium text-primary hover:underline"
        >
          Convert to customer
        </button>
      ) : null}
    </div>
  );
}
