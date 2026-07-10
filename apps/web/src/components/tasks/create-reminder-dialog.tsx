"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { createReminder } from "@/lib/api/tasks";
import { useAuthStore } from "@/stores/auth-store";

interface CreateReminderDialogProps {
  onCreated: () => void;
  onClose: () => void;
}

/** Form to schedule a reminder. */
export function CreateReminderDialog({ onCreated, onClose }: CreateReminderDialogProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [form, setForm] = useState({ title: "", message: "", remindAt: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      await createReminder(accessToken, {
        title: form.title,
        message: form.message || undefined,
        remindAt: new Date(form.remindAt).toISOString(),
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create reminder");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
        <h3 className="text-lg font-semibold">New Reminder</h3>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="space-y-2">
            <Label>Title *</Label>
            <Input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Message</Label>
            <Input
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Remind at *</Label>
            <Input
              required
              type="datetime-local"
              value={form.remindAt}
              onChange={(e) => setForm({ ...form, remindAt: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving…" : "Schedule reminder"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
