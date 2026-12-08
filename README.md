# LeadBox

**WhatsApp-first CRM for small and medium businesses.**

LeadBox helps teams capture leads from WhatsApp, social media, and website forms — then assign, track, and convert them in one place.

## Milestone 1: Foundation ✅

This milestone establishes the architectural foundation:

- **Monorepo** — Turborepo + pnpm
- **Backend** — NestJS with health check, MongoDB, Redis, Swagger
- **Frontend** — Next.js 15 landing page + dashboard layout shell
- **Infrastructure** — Docker Compose for local development
- **Shared packages** — TypeScript types shared between apps

## Milestone 2: Core Database Design ✅

- **24 MongoDB schemas** — Users, Organizations, Leads, Customers, Deals, and more
- **Multi-tenancy** — `organizationId` on every tenant document
- **Indexes** — Compound indexes scoped by organization
- **Shared types** — Enums and entity interfaces in `@leadbox/shared`
- **Seed data** — Demo org with pipeline, stages, and sample lead
- **Docs** — ER diagram, collection reference, sample documents

See [docs/database/overview.md](docs/database/overview.md) for the full database design.

## Milestone 3: Auth System ✅

- **Registration** — creates organization, admin role, pipeline, and trial subscription
- **Login / logout** — JWT access tokens + httpOnly refresh cookies
- **Token refresh** — Redis-backed rotation via `/auth/refresh`
- **Password reset** — forgot/reset flow with Redis tokens
- **Email verification** — token-based verify endpoint (email stub in dev)
- **Protected routes** — `/auth/me` + dashboard AuthGuard

See [docs/auth/overview.md](docs/auth/overview.md) for API reference and security notes.

## Milestone 4: RBAC & Multi-Tenancy ✅

- **Permission guards** — `@RequirePermissions()` + `PermissionsGuard`
- **Tenant context** — AsyncLocalStorage interceptor + `TenantScopedRepository`
- **Default roles** — Admin, Manager, Member seeded on org registration
- **Roles API** — CRUD for custom org roles (`/roles`, `/permissions`)
- **Auth enrichment** — JWT strategy resolves permissions; `/auth/me` includes role + permissions
- **Frontend** — `usePermissions()` hook, `<CanAccess>`, settings roles panel

See [docs/rbac/overview.md](docs/rbac/overview.md) for guards, tenant isolation, and API reference.

## Milestone 5: Organizations & Teams ✅

- **Organization profile** — GET/PATCH `/organizations/me`
- **Settings** — notifications, business hours, branding
- **Teams** — CRUD + member management with `TeamMember` sync
- **Users** — list, update, deactivate, invite with seat limits
- **Invitations** — Redis tokens + `/auth/accept-invite` + `/accept-invite` page
- **Settings UI** — tabbed hub (Organization, Teams, Users, Roles)

See [docs/organizations/overview.md](docs/organizations/overview.md) for API reference.

## Milestone 6: Lead Management Core ✅

- **Lead CRUD** — list, create, update, delete with tenant scoping
- **Pipeline board** — Kanban view grouped by stage (`GET /pipelines/:id/board`)
- **Assignment** — assign leads to users/teams with activity tracking
- **Activities & notes** — immutable timeline + notes on leads
- **Dashboard metrics** — total, open, won, overdue follow-ups
- **Frontend** — drag-and-drop board, create lead dialog, live dashboard stats

See [docs/leads/overview.md](docs/leads/overview.md) for API reference.

## Milestone 7: WhatsApp Integration ✅

- **Connect WhatsApp** — per-org Meta Cloud API credentials
- **Webhook** — inbound messages and delivery status from Meta
- **Lead capture** — auto-create leads from unknown WhatsApp contacts
- **Inbox** — conversations grouped by lead with unread counts
- **Outbound replies** — send messages from the dashboard (dev stub supported)
- **Activity tracking** — `message.received` / `message.sent` on lead timelines

See [docs/whatsapp/overview.md](docs/whatsapp/overview.md) for API reference and webhook setup.

## Milestone 8: Customer Management ✅

- **Customer CRUD** — list, create, update, delete with search
- **Contacts** — manage contacts per customer with primary contact flag
- **Lead conversion** — convert leads to customers (+ optional deal)
- **Activity tracking** — `lead.converted` on conversion
- **Frontend** — customers page and convert action on Kanban board

See [docs/customers/overview.md](docs/customers/overview.md) for API reference.

## Milestone 9: Deals Pipeline ✅

- **Deal CRUD** — list, create, update, delete with filters
- **Pipeline board** — Kanban view with drag-and-drop stage moves
- **Close workflows** — mark won (updates customer LTV) or lost with reason
- **Dashboard metrics** — open pipeline value, won this month
- **Activity tracking** — `deal.created`, `deal.won`, `deal.lost`

See [docs/deals/overview.md](docs/deals/overview.md) for API reference.

## Milestone 10: Tasks & Reminders ✅

- **Task CRUD** — assign, prioritize, due dates, complete/delete
- **Reminders** — schedule follow-ups with in-app notification delivery
- **Notifications** — inbox with read/unread state
- **Activity tracking** — `task.created` / `task.completed` on lead timelines
- **Dashboard metrics** — open, overdue, due today, done this week

See [docs/tasks/overview.md](docs/tasks/overview.md) for API reference.

## Milestone 11: Analytics & Reporting ✅

- **Overview KPIs** — conversion rates, pipeline value, customers
- **Pipeline funnels** — stage distribution for leads and deals
- **Conversion metrics** — lead→customer/deal rates and cycle times
- **Source & lost-reason** breakdowns
- **30-day trends** — created, converted, won, lost

See [docs/analytics/overview.md](docs/analytics/overview.md) for API reference.

## Milestone 12: Billing & Subscriptions ✅

- Plan catalog, seat limits, trial lifecycle
- Invoices with mark-paid flow
- Frontend at `/dashboard/billing`

See [docs/billing/overview.md](docs/billing/overview.md).

## Milestones 13–16: Platform Features ✅

- **M13 Templates** — WhatsApp/email/SMS templates with variables
- **M14 Attachments** — lead file upload/download (local disk, S3-ready keys)
- **M15 Audit logs** — append-only trail + Settings viewer
- **M16 Jobs** — BullMQ reminder worker + email provider hook

See [docs/platform/overview.md](docs/platform/overview.md).

## Milestone 17: Production Deployment ✅

- Production Docker Compose + nginx reverse proxy
- Prod API/Web Dockerfiles, CI pipeline
- Deployment guide

See [docs/deployment/production.md](docs/deployment/production.md).

## Quick Start

```bash
cp .env.example .env
pnpm install
docker compose -f infra/docker/docker-compose.dev.yml up --build
```

| Service | URL |
|---------|-----|
| Web | http://localhost:3000 |
| API | http://localhost:3001 |
| Swagger | http://localhost:3001/api/docs |

See [docs/deployment/local-setup.md](docs/deployment/local-setup.md) for full instructions.

**Requirements & status:** see [docs/requirements.md](docs/requirements.md) for every requirement marked done / partial / missing, plus the launch gap list.

**AI lead intent scoring:** see [docs/ai/intent-scoring.md](docs/ai/intent-scoring.md) — Claude reads each WhatsApp conversation and labels the lead hot / warm / cold / not interested, with an eval set (`pnpm --filter @leadbox/api eval:intent`).

**End-to-end QA:** follow [docs/testing/e2e-guide.md](docs/testing/e2e-guide.md) to test the complete product flow (auth → CRM → WhatsApp → analytics → billing → settings).

## Project Structure

```
leadbox/
├── apps/
│   ├── web/                    # Next.js frontend
│   └── api/                    # NestJS backend
├── packages/
│   ├── shared/                 # Shared TypeScript types
│   ├── eslint-config/
│   └── tsconfig/
├── infra/docker/               # Docker Compose & Dockerfiles
├── docs/                       # Architecture & deployment docs
└── .github/workflows/          # CI pipeline
```

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 15, React, TypeScript, Tailwind CSS, shadcn/ui |
| Backend | NestJS, TypeScript, Mongoose, Redis |
| Database | MongoDB |
| Monorepo | Turborepo, pnpm |
| Infra | Docker, Docker Compose |

## Roadmap

| Milestone | Status |
|-----------|--------|
| M1 — Foundation & Monorepo | ✅ Complete |
| M2 — Core Database Design | ✅ Complete |
| M3 — Auth System | ✅ Complete |
| M4 — RBAC & Multi-Tenancy | ✅ Complete |
| M5 — Organizations & Teams | ✅ Complete |
| M6 — Lead Management Core | ✅ Complete |
| M7 — WhatsApp Integration | ✅ Complete |
| M8 — Customer Management | ✅ Complete |
| M9 — Deals Pipeline | ✅ Complete |
| M10 — Tasks & Reminders | ✅ Complete |
| M11 — Analytics & Reporting | ✅ Complete |
| M12 — Billing & Subscriptions | ✅ Complete |
| M13 — Message Templates | ✅ Complete |
| M14 — File Attachments | ✅ Complete |
| M15 — Audit Logging | ✅ Complete |
| M16 — Background Jobs & Email | ✅ Complete |
| M17 — Production Deployment | ✅ Complete |

See [docs/architecture/overview.md](docs/architecture/overview.md) for architecture decisions.

## Scripts

```bash
pnpm dev          # Start all apps in development mode
pnpm build        # Build all apps
pnpm test         # Run all tests
pnpm lint         # Lint all packages
./scripts/smoke-test.sh   # End-to-end API smoke test (needs the stack running)
```

## License

Private — All rights reserved.
