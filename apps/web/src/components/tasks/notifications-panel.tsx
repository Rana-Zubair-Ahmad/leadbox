"use client";

import { useCallback, useEffect, useState } from "react";
import type { NotificationSummary } from "@leadbox/shared";
import { Button } from "@/components/ui/button";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api/tasks";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";

/** In-app notifications panel. */
export function NotificationsPanel() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [notifications, setNotifications] = useState<NotificationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listNotifications(accessToken);
      setNotifications(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkRead = async (id: string) => {
    if (!accessToken) return;
    await markNotificationRead(accessToken, id);
    await load();
  };

  const handleMarkAll = async () => {
    if (!accessToken) return;
    await markAllNotificationsRead(accessToken);
    await load();
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading notifications…</p>;
  if (error) return <p className="text-sm text-destructive">{error}</p>;

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={handleMarkAll}>
          Mark all read
        </Button>
      </div>
      {notifications.length === 0 ? (
        <p className="text-sm text-muted-foreground">No notifications yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {notifications.map((n) => (
            <li
              key={n.id}
              className={cn("p-4", !n.isRead && "bg-muted/40")}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{n.title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{n.body}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
                {!n.isRead && (
                  <Button size="sm" variant="ghost" onClick={() => handleMarkRead(n.id)}>
                    Read
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
