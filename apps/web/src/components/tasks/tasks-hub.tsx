"use client";

import { useState } from "react";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { CreateReminderDialog } from "@/components/tasks/create-reminder-dialog";
import { NotificationsPanel } from "@/components/tasks/notifications-panel";
import { RemindersPanel } from "@/components/tasks/reminders-panel";
import { TasksPanel } from "@/components/tasks/tasks-panel";

/** Tasks hub with reminders and notifications. */
export function TasksHub() {
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showCreateReminder, setShowCreateReminder] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => setRefreshKey((k) => k + 1);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2">
        <CanAccess permission="tasks:write">
          <Button onClick={() => setShowCreateTask(true)}>New task</Button>
          <Button variant="outline" onClick={() => setShowCreateReminder(true)}>
            New reminder
          </Button>
        </CanAccess>
      </div>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">My tasks</h3>
        <TasksPanel key={`tasks-${refreshKey}`} filter="open" onChanged={refresh} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Overdue</h3>
        <TasksPanel key={`overdue-${refreshKey}`} filter="overdue" onChanged={refresh} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Upcoming reminders</h3>
        <RemindersPanel key={`reminders-${refreshKey}`} onChanged={refresh} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Notifications</h3>
        <NotificationsPanel key={`notifications-${refreshKey}`} />
      </section>

      {showCreateTask && (
        <CreateTaskDialog onCreated={refresh} onClose={() => setShowCreateTask(false)} />
      )}
      {showCreateReminder && (
        <CreateReminderDialog onCreated={refresh} onClose={() => setShowCreateReminder(false)} />
      )}
    </div>
  );
}
