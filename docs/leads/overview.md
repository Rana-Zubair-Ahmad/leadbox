# LeadBox Lead Management (Milestone 6)

Lead CRUD, pipeline Kanban board, assignment, activity tracking, and notes.

## API Endpoints

### Leads

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/leads/metrics` | `leads:read` | Dashboard metrics |
| GET | `/leads` | `leads:read` | List/filter/search leads |
| POST | `/leads` | `leads:write` | Create lead (uses org `leadDefaults`) |
| GET | `/leads/:id` | `leads:read` | Get lead |
| PATCH | `/leads/:id` | `leads:write` | Update lead |
| DELETE | `/leads/:id` | `leads:delete` | Soft-delete lead |
| PATCH | `/leads/:id/assign` | `leads:assign` | Assign to user/team |
| PATCH | `/leads/:id/stage` | `leads:write` | Move to stage |
| POST | `/leads/:id/convert` | `leads:write` + `customers:write` | Convert to customer |
| GET | `/leads/:id/activities` | `leads:read` | Activity timeline |
| GET | `/leads/:id/notes` | `leads:read` | List notes |
| POST | `/leads/:id/notes` | `leads:write` | Add note |

### Pipelines

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/pipelines` | `leads:read` | List pipelines |
| GET | `/pipelines/:id/board` | `leads:read` | Kanban board data |

## Activity tracking

Immutable activities are recorded automatically:

| Event | Activity type |
|-------|---------------|
| Lead created | `lead.created` |
| Lead updated | `lead.updated` |
| Lead assigned | `lead.assigned` |
| Stage moved | `lead.status_changed` |
| Lead converted | `lead.converted` |
| Note added | `note.added` |

## Frontend

| Route | Description |
|-------|-------------|
| `/dashboard` | Live lead metrics |
| `/dashboard/leads` | Kanban pipeline board with drag-and-drop |

## Demo data

When `SEED_DATABASE=true`, a sample lead (Ahmed Khan) is created in the default pipeline.
