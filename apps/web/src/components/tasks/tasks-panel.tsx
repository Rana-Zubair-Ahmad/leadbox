"use client";

import { useCallback, useEffect, useState } from "react";
import { useDataChanged } from "@/hooks/use-data-changed";
import type { TaskSummary } from "@leadbox/shared";
import { TaskStatus } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { completeTask, deleteTask, listTasks } from "@/lib/api/tasks";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";

interface TasksPanelProps {
  filter?: "all" | "overdue" | "open";
  onChanged?: () => void;
}

/** Task list with complete and delete actions. */
export function TasksPanel({ filter = "open", onChanged }: TasksPanelProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [tasks, setTasks] = useState<TaskSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (quiet = false) => {
    if (!accessToken) return;
    if (!quiet) setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (filter === "overdue") params.overdue = "true";
      else if (filter === "open") params.open = "true";
      const data = await listTasks(accessToken, params);
      setTasks(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  }, [accessToken, filter]);

  useEffect(() => {
    load();
  }, [load]);

  // The AI assistant created a task: refresh the list in place.
  useDataChanged(() => {
    void load(true);
  });

  const handleComplete = async (id: string) => {
    if (!accessToken) return;
    try {
      await completeTask(accessToken, id);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete task");
    }
  };

  const handleDelete = async (id: string) => {
    if (!accessToken) return;
    try {
      await deleteTask(accessToken, id);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete task");
    }
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading tasks…</p>;
  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (tasks.length === 0) {
    return <p className="text-sm text-muted-foreground">No tasks found.</p>;
  }

  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {tasks.map((task) => {
        const overdue =
          task.dueAt &&
          task.status !== TaskStatus.COMPLETED &&
          new Date(task.dueAt) < new Date();

        return (
          <li key={task.id} className="flex items-start justify-between gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className={cn("font-medium", task.status === TaskStatus.COMPLETED && "line-through text-muted-foreground")}>
                {task.title}
              </p>
              {task.description && (
                <p className="mt-0.5 text-sm text-muted-foreground">{task.description}</p>
              )}
              <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                <span className="capitalize">{task.priority}</span>
                {task.assignedToName && <span>· {task.assignedToName}</span>}
                {task.dueAt && (
                  <span className={overdue ? "text-destructive" : ""}>
                    · Due {new Date(task.dueAt).toLocaleString()}
                  </span>
                )}
              </div>
            </div>
            {task.status !== TaskStatus.COMPLETED && (
              <CanAccess permission="tasks:write">
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleComplete(task.id)}>
                    Done
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(task.id)}>
                    Delete
                  </Button>
                </div>
              </CanAccess>
            )}
          </li>
        );
      })}
    </ul>
  );
}
