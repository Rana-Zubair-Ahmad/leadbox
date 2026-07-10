"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { listCustomers } from "@/lib/api/customers";
import { createDeal, loadDefaultDealBoard } from "@/lib/api/deals";
import { useAuthStore } from "@/stores/auth-store";

interface CreateDealDialogProps {
  onCreated: () => void;
  onClose: () => void;
}

/** Form to create a new deal. */
export function CreateDealDialog({ onCreated, onClose }: CreateDealDialogProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [customers, setCustomers] = useState<Array<{ id: string; name: string }>>([]);
  const [pipelineId, setPipelineId] = useState("");
  const [stages, setStages] = useState<Array<{ id: string; name: string }>>([]);
  const [form, setForm] = useState({
    customerId: "",
    stageId: "",
    title: "",
    value: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    listCustomers(accessToken, { limit: 100 })
      .then((data) => setCustomers(data.items.map((c) => ({ id: c.id, name: c.name }))))
      .catch(() => setCustomers([]));
    loadDefaultDealBoard(accessToken)
      .then((board) => {
        if (!board) return;
        setPipelineId(board.pipeline.id);
        setStages(board.stages.map((s) => ({ id: s.id, name: s.name })));
        const firstStage = board.stages.find((s) => s.order === 0) ?? board.stages[0];
        if (firstStage) setForm((f) => ({ ...f, stageId: firstStage.id }));
      })
      .catch(() => undefined);
  }, [accessToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !pipelineId) return;
    setLoading(true);
    setError(null);
    try {
      await createDeal(accessToken, {
        customerId: form.customerId,
        pipelineId,
        stageId: form.stageId,
        title: form.title,
        value: Number(form.value) || 0,
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create deal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
        <h3 className="text-lg font-semibold">New Deal</h3>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="space-y-2">
            <Label>Customer *</Label>
            <select
              required
              value={form.customerId}
              onChange={(e) => setForm({ ...form, customerId: e.target.value })}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Select customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label>Stage *</Label>
            <select
              required
              value={form.stageId}
              onChange={(e) => setForm({ ...form, stageId: e.target.value })}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label>Title *</Label>
            <Input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Value *</Label>
            <Input
              required
              type="number"
              min={0}
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !form.customerId}>
              {loading ? "Creating…" : "Create deal"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
