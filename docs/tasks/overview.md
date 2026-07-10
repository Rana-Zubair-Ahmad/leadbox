# LeadBox Tasks & Reminders (Milestone 10)

Follow-up tasks, scheduled reminders, and in-app notifications.

## Features

- **Task CRUD** — create, list, update, complete, delete
- **Assignment** — assign tasks to team members with priority and due dates
- **Lead linking** — tasks linked to leads record `task.created` / `task.completed` activities
- **Reminders** — schedule follow-up reminders with auto in-app notification delivery
- **Notifications** — in-app notification inbox when reminders fire
- **Dashboard metrics** — open, overdue, due today, completed this week

## API Endpoints

### Tasks

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/tasks/metrics` | `tasks:read` | Dashboard metrics |
| GET | `/tasks` | `tasks:read` | List/filter tasks (`open`, `overdue`) |
| POST | `/tasks` | `tasks:write` | Create task |
| GET | `/tasks/:id` | `tasks:read` | Get task |
| PATCH | `/tasks/:id` | `tasks:write` | Update task |
| PATCH | `/tasks/:id/complete` | `tasks:write` | Mark completed |
| DELETE | `/tasks/:id` | `tasks:write` | Soft-delete task |

### Reminders

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/reminders` | `tasks:read` | List user reminders |
| GET | `/reminders/upcoming` | `tasks:read` | Next 7 days |
| POST | `/reminders` | `tasks:write` | Schedule reminder |
| PATCH | `/reminders/:id/cancel` | `tasks:write` | Cancel reminder |

### Notifications

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/notifications` | `tasks:read` | List notifications |
| GET | `/notifications/unread-count` | `tasks:read` | Unread count |
| PATCH | `/notifications/:id/read` | `tasks:read` | Mark one read |
| PATCH | `/notifications/read-all` | `tasks:read` | Mark all read |

## Reminder delivery

Due reminders are processed when listing reminders or notifications (on-read processing for M10). When `remindAt` passes:

1. Creates an in-app `Notification` with type `reminder`
2. Sets reminder status to `sent`

BullMQ background workers are planned for a later milestone.

## Permissions

New permissions added in M10:

- `tasks:read`
- `tasks:write`

Included in Admin, Manager, and Member default roles.

## Frontend

| Route | Description |
|-------|-------------|
| `/dashboard/tasks` | Tasks, reminders, notifications hub |
| `/dashboard` | Task metrics section |

## Demo note

If upgrading from M9, re-seed or re-login after permissions sync. New orgs registered after M10 include task permissions automatically.
