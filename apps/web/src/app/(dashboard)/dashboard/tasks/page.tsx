import { TasksHub } from "@/components/tasks/tasks-hub";

/** Tasks and reminders page — Milestone 10. */
export default function TasksPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Tasks</h2>
        <p className="mt-2 text-muted-foreground">
          Manage follow-up tasks, schedule reminders, and view notifications.
        </p>
      </div>
      <TasksHub />
    </div>
  );
}
