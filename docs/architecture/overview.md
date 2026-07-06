# LeadBox Architecture Overview

## Product

LeadBox is a **WhatsApp-first CRM** for small and medium businesses. It helps teams capture leads from multiple channels, assign them, track status, and close deals.

## High-Level Architecture

```mermaid
flowchart TB
    subgraph Client
        Browser[Browser / PWA]
        WhatsApp[WhatsApp Business API]
    end

    subgraph Edge
        CF[Cloudflare CDN + WAF]
        NG[Nginx Reverse Proxy]
    end

    subgraph Apps
        WEB[Next.js Frontend]
        API[NestJS API]
        WS[Socket.IO]
    end

    subgraph Data
        MONGO[(MongoDB)]
        REDIS[(Redis)]
        S3[(AWS S3)]
    end

    subgraph Workers
        BULL[BullMQ Workers]
    end

    Browser --> CF --> NG
    NG --> WEB
    NG --> API
    API --> MONGO
    API --> REDIS
    WhatsApp -->|webhook| API
```

## Monorepo Structure

```
leadbox/
├── apps/
│   ├── web/          # Next.js 15 frontend
│   └── api/          # NestJS backend
├── packages/
│   ├── shared/       # Shared TypeScript types
│   ├── eslint-config/
│   └── tsconfig/
├── infra/docker/     # Docker Compose & Dockerfiles
└── docs/             # Documentation
```

## Key Architectural Decisions (M1)

### Monorepo with Turborepo + pnpm

One repository for frontend, backend, and shared packages. Enables atomic PRs, shared types, and unified CI.

### Clean Architecture (NestJS)

| Layer | Location | Responsibility |
|-------|----------|----------------|
| Presentation | `controllers/` | HTTP request/response |
| Application | `services/` | Business logic |
| Domain | `schemas/`, types | Entities and rules |
| Infrastructure | `database/`, external APIs | Persistence, third-party |

### Multi-Tenancy (decided in M1, implemented in M4)

**Shared database + `organizationId` on every document.**

Every query must include `{ organizationId: req.user.organizationId }`. Guards and repository patterns enforce this to prevent cross-tenant data leaks.

### Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 15, React, TypeScript, Tailwind, shadcn/ui |
| Backend | NestJS, TypeScript, Mongoose, Redis |
| Database | MongoDB |
| Cache/Queues | Redis, BullMQ (M9+) |
| Infra | Docker, GitHub Actions, AWS/DO (M17) |

## Milestone 1 Deliverables

- Monorepo scaffold with Turborepo + pnpm
- NestJS API with `GET /api/v1/health`
- MongoDB + Redis connections
- Swagger docs at `/api/docs`
- Next.js landing page + dashboard layout shell
- Docker Compose for local development

## Milestone 2 Deliverables

- 24 MongoDB collections with Mongoose schemas
- Multi-tenancy via `organizationId` on all tenant documents
- Compound indexes optimized for tenant-scoped queries
- Shared TypeScript types and enums in `@leadbox/shared`
- Soft-delete pattern on recoverable entities
- Development seed data (`SEED_DATABASE=true`)
- Database documentation with ER diagram

See [docs/database/overview.md](../database/overview.md) for full schema reference.

## Milestone 3 Deliverables

- JWT access tokens + Redis-backed refresh tokens (httpOnly cookie rotation)
- Registration (creates org, admin role, pipeline, trial subscription)
- Login, logout, `/auth/me`, forgot/reset password, email verification stubs
- Frontend login/register forms, Zustand auth store, dashboard AuthGuard
- Auth tests and documentation

See [docs/auth/overview.md](../auth/overview.md) for full auth reference.

See [docs/rbac/overview.md](../rbac/overview.md) for full RBAC reference.

## Milestone 7 Deliverables

- WhatsApp Business API connection per organization (`/integrations/whatsapp`)
- Meta webhook for inbound messages and delivery status
- Auto lead capture from unknown WhatsApp contacts
- Conversation inbox and outbound messaging API
- Dashboard WhatsApp page with connect panel and chat UI
- Dev simulation endpoint and stub API client

See [docs/whatsapp/overview.md](../whatsapp/overview.md) for full WhatsApp reference.

## Next: Milestone 8

Customer management — convert leads to customers and manage contact records.
