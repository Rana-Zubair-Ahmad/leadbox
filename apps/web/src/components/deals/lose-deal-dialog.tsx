"use client";

import { useState } from "react";
import type { DealSummary } from "@leadbox/shared";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { markDealLost } from "@/lib/api/deals";
import { useAuthStore } from "@/stores/auth-store";

interface LoseDealDialogProps {
  deal: DealSummary;
  onClosed: () => void;
  onClose: () => void;
}

/** Mark a deal as lost with optional reason. */
export function LoseDealDialog({ deal, onClosed, onClose }: LoseDealDialogProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      await markDealLost(accessToken, deal.id, reason || undefined);
      onClosed();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to close deal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
        <h3 className="text-lg font-semibold">Mark deal as lost</h3>
        <p className="mt-1 text-sm text-muted-foreground">{deal.title}</p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="space-y-2">
            <Label>Reason (optional)</Label>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Chose competitor"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="outline" disabled={loading}>
              {loading ? "Closing…" : "Mark lost"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
