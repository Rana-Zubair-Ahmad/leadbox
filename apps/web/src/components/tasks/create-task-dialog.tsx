"use client";

import { useEffect, useState } from "react";
import { Priority } from "@leadbox/shared";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { createTask } from "@/lib/api/tasks";
import { listUsers } from "@/lib/api/users";
import { useAuthStore } from "@/stores/auth-store";

interface CreateTaskDialogProps {
  onCreated: () => void;
  onClose: () => void;
}

/** Form to create a new task. */
export function CreateTaskDialog({ onCreated, onClose }: CreateTaskDialogProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const [users, setUsers] = useState<Array<{ id: string; name: string }>>([]);
  const [form, setForm] = useState({
    title: "",
    description: "",
    assignedTo: "",
    priority: Priority.MEDIUM,
    dueAt: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    listUsers(accessToken)
      .then((data) => {
        const mapped = data.map((u) => ({
          id: u.id,
          name: [u.firstName, u.lastName].filter(Boolean).join(" "),
        }));
        setUsers(mapped);
        if (currentUserId) {
          setForm((f) => ({ ...f, assignedTo: currentUserId }));
        }
      })
      .catch(() => {
        // Members often lack users:read — default assignee to self.
        if (currentUserId) {
          setUsers([{ id: currentUserId, name: "Me" }]);
          setForm((f) => ({ ...f, assignedTo: currentUserId }));
        } else {
          setUsers([]);
        }
      });
  }, [accessToken, currentUserId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      await createTask(accessToken, {
        title: form.title,
        description: form.description || undefined,
        assignedTo: form.assignedTo,
        priority: form.priority,
        dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : undefined,
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
        <h3 className="text-lg font-semibold">New Task</h3>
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
            <Label>Description</Label>
            <Input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Assign to *</Label>
            <select
              required
              value={form.assignedTo}
              onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Select user</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label>Priority</Label>
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {Object.values(Priority).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label>Due date</Label>
            <Input
              type="datetime-local"
              value={form.dueAt}
              onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Creating…" : "Create task"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
