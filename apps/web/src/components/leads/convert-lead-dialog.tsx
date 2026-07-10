"use client";

import { useState } from "react";
import type { LeadSummary } from "@leadbox/shared";
import { Button } from "@/components/ui/button";
import { convertLead } from "@/lib/api/customers";
import { useAuthStore } from "@/stores/auth-store";

interface ConvertLeadDialogProps {
  lead: LeadSummary;
  onConverted: () => void;
  onClose: () => void;
}

/** Convert a lead to a customer (and optional deal). */
export function ConvertLeadDialog({ lead, onConverted, onClose }: ConvertLeadDialogProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [createDeal, setCreateDeal] = useState(Boolean(lead.value));
  const [dealTitle, setDealTitle] = useState(
    lead.company ? `${lead.company} — Deal` : `${lead.firstName} — Deal`,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      await convertLead(accessToken, lead.id, {
        createDeal,
        dealTitle: createDeal ? dealTitle : undefined,
      });
      onConverted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to convert lead");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
        <h3 className="text-lg font-semibold">Convert to customer</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {[lead.firstName, lead.lastName].filter(Boolean).join(" ")}
          {lead.company ? ` · ${lead.company}` : ""}
        </p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={createDeal}
              onChange={(e) => setCreateDeal(e.target.checked)}
            />
            Create deal from lead value
            {lead.value ? ` (${lead.currency} ${lead.value.toLocaleString()})` : ""}
          </label>
          {createDeal && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Deal title</label>
              <input
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={dealTitle}
                onChange={(e) => setDealTitle(e.target.value)}
              />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Converting…" : "Convert"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
