# LeadBox Deals Pipeline (Milestone 9)

Manage sales deals on a Kanban board, move stages, and close deals as won or lost.

## Features

- **Deal CRUD** — list, create, update, delete with tenant scoping
- **Pipeline board** — Kanban view grouped by stage (`GET /pipelines/:id/deals-board`)
- **Stage moves** — drag-and-drop updates stage and probability
- **Close workflows** — mark won (updates customer lifetime value) or lost with reason
- **Dashboard metrics** — total, open, won this month, open pipeline value
- **Activity tracking** — `deal.created`, `deal.won`, `deal.lost`

## API Endpoints

### Deals

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/deals/metrics` | `deals:read` | Dashboard metrics |
| GET | `/deals` | `deals:read` | List/filter deals |
| POST | `/deals` | `deals:write` | Create deal |
| GET | `/deals/:id` | `deals:read` | Get deal |
| PATCH | `/deals/:id` | `deals:write` | Update open deal |
| DELETE | `/deals/:id` | `deals:write` | Soft-delete deal |
| PATCH | `/deals/:id/stage` | `deals:write` | Move to stage |
| PATCH | `/deals/:id/win` | `deals:write` | Mark won |
| PATCH | `/deals/:id/lose` | `deals:write` | Mark lost |

### Pipelines

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/pipelines/:id/deals-board` | `deals:read` | Kanban board data |

## Close workflows

**Won**
- Sets `status: won`, `closedAt`, `probability: 100`
- Moves to Won stage when present
- Increments customer `lifetimeValue` by deal value
- Records `deal.won` activity

**Lost**
- Sets `status: lost`, `closedAt`, optional `lostReason`
- Moves to Lost stage when present
- Records `deal.lost` activity

## Frontend

| Route | Description |
|-------|-------------|
| `/dashboard/deals` | Kanban board with create, drag, win/lose |
| `/dashboard` | Deal metrics alongside lead metrics |

## Creating deals from lead conversion

When converting a lead with `createDeal: true` (M8), a deal is automatically created in the lead's pipeline stage.
