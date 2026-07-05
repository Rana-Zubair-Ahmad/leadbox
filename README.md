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
| M6 — Lead Management Core | Next |

See [docs/architecture/overview.md](docs/architecture/overview.md) for architecture decisions.

## Scripts

```bash
pnpm dev          # Start all apps in development mode
pnpm build        # Build all apps
pnpm test         # Run all tests
pnpm lint         # Lint all packages
```

## License

Private — All rights reserved.
