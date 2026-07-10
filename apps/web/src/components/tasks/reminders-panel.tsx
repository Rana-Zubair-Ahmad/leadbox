"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReminderSummary } from "@leadbox/shared";
import { ReminderStatus } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { cancelReminder, listUpcomingReminders } from "@/lib/api/tasks";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

interface RemindersPanelProps {
  onChanged?: () => void;
}

/** Upcoming reminders list. */
export function RemindersPanel({ onChanged }: RemindersPanelProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [reminders, setReminders] = useState<ReminderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listUpcomingReminders(accessToken);
      setReminders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reminders");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async (id: string) => {
    if (!accessToken) return;
    try {
      await cancelReminder(accessToken, id);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel reminder");
    }
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading reminders…</p>;
  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (reminders.length === 0) {
    return <p className="text-sm text-muted-foreground">No upcoming reminders.</p>;
  }

  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {reminders.map((reminder) => (
        <li key={reminder.id} className="flex items-start justify-between gap-3 p-4">
          <div>
            <p className="font-medium">{reminder.title}</p>
            {reminder.message && (
              <p className="mt-0.5 text-sm text-muted-foreground">{reminder.message}</p>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              {new Date(reminder.remindAt).toLocaleString()}
              <span
                className={cn(
                  "ml-2 capitalize",
                  reminder.status === ReminderStatus.SENT && "text-primary",
                )}
              >
                · {reminder.status}
              </span>
            </p>
          </div>
          {reminder.status === ReminderStatus.SCHEDULED && (
            <CanAccess permission="tasks:write">
              <Button size="sm" variant="ghost" onClick={() => handleCancel(reminder.id)}>
                Cancel
              </Button>
            </CanAccess>
          )}
        </li>
      ))}
    </ul>
  );
}
