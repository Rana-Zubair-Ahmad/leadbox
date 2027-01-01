<div align="center">

# 📥 LeadBox

**A WhatsApp-first CRM for small and medium businesses, with AI lead scoring.**

Capture leads from WhatsApp, let Claude judge who is actually interested, then assign, follow up and convert them, all in one multi-tenant app.

![Node](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-10-F69220?logo=pnpm&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-7-47A248?logo=mongodb&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white)
![Claude](https://img.shields.io/badge/AI-Claude-D97757?logo=anthropic&logoColor=white)

[Quick start](#-quick-start) · [Architecture](#-architecture) · [AI lead scoring](#-ai-lead-intent-scoring) · [Project structure](#-project-structure) · [Testing](#-testing) · [Docs](#-documentation)

</div>

---

## ✨ What it does

```mermaid
flowchart LR
    A["💬 Customer messages<br/>on WhatsApp"] --> B["📇 Lead created<br/>automatically"]
    B --> C["🤖 AI scores interest<br/>🔥 hot · 🌤 warm · ❄️ cold · 🚫 no"]
    C --> D["👤 Agent follows up<br/>hottest first"]
    D --> E["🤝 Convert to<br/>customer + deal"]
    E --> F["📊 Analytics<br/>& reports"]
```

| Area | Features |
|---|---|
| **Leads** | CRUD, Kanban pipeline with drag and drop, assignment, notes, activity timeline, attachments |
| **WhatsApp** | Meta Cloud API webhook, auto lead capture, shared inbox, replies, templates, dev simulator |
| **AI** | Claude classifies each conversation's intent with a score, reason and next step, plus agent corrections and an eval set. **Lead extractor:** paste any WhatsApp chat and get name, phone, budget, requirement and hot/warm/cold as JSON, saved as a lead. **Assistant:** ask in chat ("mark Bilal as contacted", "remind me to call him tomorrow") and Claude does it with tools |
| **Sales** | Customers & contacts, lead conversion, deals pipeline, won/lost tracking |
| **Follow-up** | Tasks, reminders (BullMQ), in-app notifications |
| **Insights** | KPIs, funnels, conversion rates, source and lost-reason breakdowns, 30-day trends |
| **Teams** | Organizations, teams, users, invitations, roles & permissions (RBAC), audit log |
| **Billing** | Plans, seat limits, trials, invoices |

---

## 🚀 Quick start

**Prerequisites:** Node 20+, pnpm 10, Docker.

```bash
git clone https://github.com/Rana-Zubair-Ahmad/leadbox.git && cd leadbox
cp .env.example .env
pnpm install
```

**Option A: everything in Docker**

```bash
docker compose -f infra/docker/docker-compose.dev.yml up --build
```

**Option B: databases in Docker, apps on your machine (faster hot reload)**

```bash
docker compose -f infra/docker/docker-compose.dev.yml up -d mongodb redis
pnpm dev
```

| Service | URL |
|---|---|
| 🌐 Web app | http://localhost:3000 |
| ⚙️ API | http://localhost:3001/api/v1 |
| 📘 Swagger docs | http://localhost:3001/api/docs |
| ❤️ Health check | http://localhost:3001/api/v1/health |

Then register at http://localhost:3000/register. Registration creates your organization, admin role, default pipeline and trial.

> 💡 **No WhatsApp account?** `WHATSAPP_DEV_MODE=true` (the default) enables `POST /api/v1/whatsapp/dev/simulate-inbound`, so you can fake incoming messages. **No Claude key?** AI scoring falls back to keyword rules automatically.

Want demo data? Set `SEED_DATABASE=true` in `.env` and restart the API.

---

## 🏗 Architecture

```mermaid
flowchart TB
    subgraph Client
        U["👤 Agent / Manager<br/>browser"]
        M["📱 Meta WhatsApp<br/>Cloud API"]
    end

    subgraph Web["apps/web · Next.js 15"]
        W["App Router pages<br/>React 19 · Tailwind · Zustand"]
    end

    subgraph API["apps/api · NestJS 11  (/api/v1)"]
        G["Guards<br/>JWT → Tenant → Permissions"]
        MOD["Feature modules<br/>leads · whatsapp · deals · tasks · ai · …"]
        Q["BullMQ workers<br/>reminders · lead-scoring"]
    end

    subgraph Data
        DB[("🍃 MongoDB<br/>25 collections")]
        R[("🟥 Redis<br/>tokens · queues")]
    end

    CL["🤖 Claude API"]

    U -->|HTTPS| W
    W -->|REST + JWT| G
    M -->|webhook| MOD
    G --> MOD
    MOD --> DB
    MOD -->|enqueue| R
    R --> Q
    Q --> DB
    Q -->|classify intent| CL
    MOD -->|send message| M
```

### Request lifecycle

Every tenant request goes through the same pipeline, so data from one organization can never leak into another.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant J as JwtAuthGuard
    participant T as TenantGuard + TenantContext
    participant P as PermissionsGuard
    participant C as Controller / Service
    participant D as MongoDB

    B->>J: GET /api/v1/leads (Bearer token)
    J->>J: verify JWT, load user + role permissions
    J->>T: user.organizationId
    T->>T: store org in AsyncLocalStorage
    T->>P: @RequirePermissions("leads:read")
    P-->>B: 403 if missing
    P->>C: allowed
    C->>D: find({ organizationId, ... })
    D-->>C: tenant-scoped documents
    C-->>B: 200 JSON
```

### Authentication

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant R as Redis
    B->>A: POST /auth/login
    A->>R: store refresh token id
    A-->>B: access token (15 min) + httpOnly refresh cookie (7 days)
    Note over B,A: access token expires
    B->>A: POST /auth/refresh (cookie)
    A->>R: rotate: revoke old, store new
    A-->>B: new access token + new cookie
```

---

## 🤖 AI lead intent scoring

Agents message dozens of people a day and then have to guess who is actually interested. LeadBox reads each WhatsApp conversation and decides for them.

```mermaid
sequenceDiagram
    autonumber
    participant C as Customer
    participant WA as WhatsApp webhook
    participant Q as lead-scoring queue
    participant S as LeadScoringService
    participant AI as Claude (or keyword rules)
    participant UI as Leads board

    C->>WA: "10 marla plot available hai?"
    C->>WA: "Kal site visit kar sakte hain?"
    WA->>Q: enqueue(lead), same job id, 15 s debounce
    Note over Q: burst of messages → one AI call
    Q->>S: process job
    S->>S: last 30 messages → mask phones/emails/IDs
    S->>AI: transcript + versioned prompt (intent-v1)
    AI-->>S: {label: hot, score: 86, reason, next_action}
    S->>UI: lead.intent saved + activity logged
    UI-->>UI: 🔥 Hot · 86 shown, sorted to top
    Note over UI: Agent can correct → saved as feedback
```

| Engineering concern | How it's handled |
|---|---|
| Reliable output | JSON-schema structured outputs, then validation; the score is clamped to its label's band |
| Privacy | Phones, emails, CNICs, cards and IBANs are masked before leaving the server |
| Prompt injection | Conversation wrapped in tags, `<` escaped, model told it's data, not instructions |
| Cost & latency | Debounced queue, low effort, last 30 messages only |
| Failures | Exponential retries; refusals and empty chats are marked unrecoverable |
| No API key | `RulesIntentClassifier` keyword baseline (English, Urdu, Roman Urdu) |
| Quality | 60-conversation labelled eval: accuracy, macro F1, confusion matrix, per language, cost |
| Learning loop | Agent corrections stored with the original label, model and prompt version |

```bash
cd apps/api
pnpm eval:intent                     # keyword baseline (free): 71.7% accuracy
pnpm eval:intent --provider claude   # Claude (needs ANTHROPIC_API_KEY, billed)
```

📖 Full write-up with design decisions and results: **[docs/ai/intent-scoring.md](docs/ai/intent-scoring.md)**

### Lead extractor: paste a chat, get a lead

For chats that happen on an agent's own phone. Leads → **✨ Extract from chat**, or call the API:

```bash
curl -X POST http://localhost:3001/api/v1/leads/extract \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"chat":"12/08/2026, 10:21 pm - +92 333 1112222: Mera naam Bilal hai, 10 marla chahiye, budget 1.5 crore tak. Kal visit kar sakte hain?"}'
```

```json
{
  "name": "Bilal", "phone": "+923331112222",
  "budget": { "min": null, "max": 15000000, "currency": "PKR", "text": "1.5 crore tak" },
  "requirement": "10 marla plot", "location": null, "timeline": "tomorrow",
  "intent": { "label": "hot", "score": 86, "reason": "…", "nextAction": "…" }
}
```

```mermaid
flowchart LR
    A["📋 Pasted chat"] --> B["Parser<br/>Android · iPhone · plain"]
    B --> C["Phone/email<br/>regex, stays local"]
    B --> D["Claude<br/>name · budget · need · intent"]
    C & D --> E{"Same phone?"}
    E -->|yes| F["Update lead"]
    E -->|no| G["New lead"]
    F & G --> H[("lead_extractions")]
```

The chat parser runs in the browser too, so you confirm who the customer is before anything is sent. Without an API key a regex and keyword extractor is used instead. 📖 **[docs/ai/lead-extractor.md](docs/ai/lead-extractor.md)**

### AI assistant: ask the chat to do things

The **✨ Ask AI** button opens a chat where Claude uses three tools on your data, with your role's permissions:

| Tool | Example request |
|---|---|
| `search_leads` | "Show my hot leads" · "find 0333 1112222" |
| `update_lead_status` | "Mark Bilal as contacted" (the card moves to that stage) |
| `create_follow_up_task` | "Remind me to call Bilal tomorrow at 11" |

```mermaid
flowchart LR
    U["💬 Agent message"] --> L{"Claude<br/>tool loop"}
    L -->|tool_use| T["Toolbox<br/>org scope · permission · validation"]
    T --> DB[("MongoDB")]
    T -->|tool_result| L
    L -->|answer| R["Reply + list of changes"]
```

Manual tool-use loop, max 8 model calls and 10 changes per message, every change logged on the lead's timeline. 📖 **[docs/ai/assistant.md](docs/ai/assistant.md)**

---

## 🗃 Data model (core)

All tenant documents carry `organizationId` and are indexed by it. See [docs/database/overview.md](docs/database/overview.md) for all 25 collections.

```mermaid
erDiagram
    Organization ||--o{ User : has
    Organization ||--o{ Team : has
    Organization ||--o{ Role : defines
    Organization ||--o{ Pipeline : owns
    Organization ||--|| Subscription : has
    Role ||--o{ User : assigned
    Pipeline ||--o{ Stage : contains
    Stage ||--o{ Lead : holds
    Lead ||--o{ WhatsAppMessage : exchanges
    Lead ||--o{ Activity : tracks
    Lead ||--o{ Note : has
    Lead ||--o{ Task : has
    Lead ||--o| Customer : converts_to
    Customer ||--o{ Contact : has
    Customer ||--o{ Deal : has
    User ||--o{ Notification : receives

    Lead {
        ObjectId organizationId
        string firstName
        string phone
        string source
        ObjectId stageId
        ObjectId assignedTo
        number score
        object intent "label, score, reason, nextAction, source, model"
    }
```

### Lead lifecycle

```mermaid
stateDiagram-v2
    [*] --> New: WhatsApp message / manual / import
    New --> Contacted
    Contacted --> Qualified
    Qualified --> Proposal
    Proposal --> Won: convert → Customer + Deal
    Proposal --> Lost: lost reason
    New --> Lost
    Contacted --> Lost
    Won --> [*]
    Lost --> [*]
```

---

## 📁 Project structure

```
leadbox/
├── apps/
│   ├── api/                         NestJS backend
│   │   ├── src/
│   │   │   ├── common/              guards, decorators, tenant context, audit interceptor
│   │   │   ├── config/              env configuration
│   │   │   ├── database/            Mongoose schemas + seed
│   │   │   └── modules/             one folder per feature ↓
│   │   │       ├── ai/              intent classifiers, prompt, queue, worker
│   │   │       ├── auth/  rbac/  users/  teams/  organizations/
│   │   │       ├── leads/  pipelines/  customers/  deals/
│   │   │       ├── whatsapp/  templates/  integrations/
│   │   │       ├── tasks/  notifications/  jobs/
│   │   │       └── analytics/  billing/  attachments/  audit/  health/
│   │   ├── eval/                    AI eval dataset, runner, results
│   │   └── test/                    Jest unit tests
│   └── web/                         Next.js frontend
│       └── src/
│           ├── app/                 routes: (auth), (dashboard)/dashboard/*
│           ├── components/          UI by feature (leads, whatsapp, settings, …)
│           ├── lib/api/             typed API clients
│           └── hooks/  stores/      usePermissions, Zustand auth store
├── packages/
│   ├── shared/                      enums + types shared by api and web
│   ├── eslint-config/               ESLint 9 flat configs
│   └── tsconfig/                    shared tsconfig bases
├── infra/docker/                    dev + prod compose, Dockerfiles, nginx
├── scripts/smoke-test.sh            30-check end-to-end API test
├── docs/                            per-feature docs (see below)
└── .github/workflows/ci.yml         install → lint → test → build
```

### How the packages depend on each other

```mermaid
flowchart LR
    shared["@leadbox/shared<br/>enums · types"]
    tsconfig["@leadbox/tsconfig"]
    eslint["@leadbox/eslint-config"]
    api["@leadbox/api"]
    web["@leadbox/web"]
    shared --> api
    shared --> web
    tsconfig --> api & web & shared
    eslint --> api & shared
```

> `@leadbox/shared` is compiled to `dist/`. After changing it, run `pnpm --filter @leadbox/shared build` (Turborepo does this automatically for `pnpm build`).

---

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Zustand |
| Backend | NestJS 11, Mongoose 8, Passport JWT, class-validator, Swagger |
| Data | MongoDB 7, Redis 7 |
| Jobs | BullMQ (reminders, AI lead scoring) |
| AI | Anthropic Claude via `@anthropic-ai/sdk` |
| Tooling | Turborepo, pnpm workspaces, ESLint 9, Prettier, Jest |
| Infra | Docker Compose, nginx, GitHub Actions |

---

## ⚙️ Configuration

Copy `.env.example` to `.env`. The most important variables:

| Variable | Default | Purpose |
|---|---|---|
| `MONGODB_URI` | `mongodb://localhost:27017/leadbox` | Database |
| `REDIS_URL` | `redis://localhost:6379` | Refresh tokens, queues |
| `JWT_SECRET` | *change me* | Sign access tokens (32+ chars in production) |
| `CORS_ORIGIN` / `WEB_URL` | `http://localhost:3000` | Frontend origin |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001` | Where the web app calls the API |
| `WHATSAPP_DEV_MODE` | `true` | Stub Meta API + enable the inbound simulator |
| `WHATSAPP_PHONE_NUMBER_ID` · `WHATSAPP_BUSINESS_ACCOUNT_ID` · `WHATSAPP_ACCESS_TOKEN` | — | WhatsApp Cloud API number (required in production) |
| `WHATSAPP_VERIFY_TOKEN` · `WHATSAPP_APP_SECRET` | — | Webhook verification and signature check at `/webhooks/whatsapp` |
| `WHATSAPP_API_VERSION` | `v26.0` | Graph API version |
| `WHATSAPP_ORGANIZATION_ID` | — | Organization that owns the number, when there are several |
| `EMAIL_PROVIDER` | `console` | `console` logs emails; `smtp` sends them |
| `SEED_DATABASE` | `false` | Create demo data on start |
| `AI_INTENT_PROVIDER` | `auto` | `auto` · `anthropic` · `rules` · `off` |
| `ANTHROPIC_API_KEY` | — | Enables Claude scoring, the extractor and the assistant |
| `AI_ASSISTANT_MODEL` | `AI_INTENT_MODEL` | Model for the chat assistant |
| `AI_INTENT_DEBOUNCE_MS` | `15000` | Wait after the last message before scoring |

---

## 🧪 Testing

```mermaid
flowchart LR
    U["🧩 Unit tests<br/>pnpm test<br/>Jest · api + web"] --> S["🔁 API smoke test<br/>./scripts/smoke-test.sh<br/>30 live checks"]
    S --> E["🧭 Manual E2E<br/>docs/testing/e2e-guide.md"]
    U --> AI["🤖 AI eval<br/>pnpm eval:intent<br/>accuracy · F1 · cost"]
```

```bash
pnpm test                   # all unit tests
pnpm lint                   # ESLint across the monorepo
pnpm build                  # type-check + build everything
./scripts/smoke-test.sh     # needs the stack running
```

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs install → build shared → lint → test → build on every push.

> ⚠️ Don't run `pnpm build` while `pnpm dev` is running. It overwrites `apps/web/.next` and the dev server starts returning 404s for chunks. Fix: stop dev, `rm -rf apps/web/.next`, start again.

---

## 🛠 Common tasks

<details>
<summary><b>Add a new API feature module</b></summary>

1. Create `apps/api/src/modules/<feature>/` with `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/`.
2. Protect the controller with `@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)` and each route with `@RequirePermissions("<feature>:read")`.
3. Always filter queries by `organizationId` (or use `TenantScopedRepository`).
4. Put shared enums/types in `packages/shared` and rebuild it.
5. Register the module in `app.module.ts` and add tests in `apps/api/test/<feature>/`.

</details>

<details>
<summary><b>Simulate an inbound WhatsApp message</b></summary>

```bash
curl -X POST http://localhost:3001/api/v1/whatsapp/dev/simulate-inbound \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"from":"+923001234567","body":"Is the 10 marla plot available?","contactName":"Bilal"}'
```

A lead is created (or matched by phone), the message shows in the inbox, and the lead is scored about 15 seconds later.

</details>

<details>
<summary><b>Change the AI prompt</b></summary>

1. Edit `apps/api/src/modules/ai/intent/prompt.ts` and bump `PROMPT_VERSION`.
2. Run `pnpm eval:intent --provider claude` and compare it with the previous report in `apps/api/eval/results/`.
3. Keep the change only if accuracy improves without new severe (hot ↔ not interested) errors.

</details>

---

## 📚 Documentation

| Topic | Doc |
|---|---|
| Architecture decisions | [docs/architecture/overview.md](docs/architecture/overview.md) |
| Database & ER diagram | [docs/database/overview.md](docs/database/overview.md) |
| Auth | [docs/auth/overview.md](docs/auth/overview.md) |
| RBAC & multi-tenancy | [docs/rbac/overview.md](docs/rbac/overview.md) |
| Organizations & teams | [docs/organizations/overview.md](docs/organizations/overview.md) |
| Leads | [docs/leads/overview.md](docs/leads/overview.md) |
| WhatsApp | [docs/whatsapp/overview.md](docs/whatsapp/overview.md) |
| **AI lead scoring** | [docs/ai/intent-scoring.md](docs/ai/intent-scoring.md) |
| **AI lead extractor** | [docs/ai/lead-extractor.md](docs/ai/lead-extractor.md) |
| **AI assistant (tools)** | [docs/ai/assistant.md](docs/ai/assistant.md) |
| Customers · Deals · Tasks | [customers](docs/customers/overview.md) · [deals](docs/deals/overview.md) · [tasks](docs/tasks/overview.md) |
| Analytics · Billing | [analytics](docs/analytics/overview.md) · [billing](docs/billing/overview.md) |
| Templates, attachments, audit, jobs | [docs/platform/overview.md](docs/platform/overview.md) |
| Local setup | [docs/deployment/local-setup.md](docs/deployment/local-setup.md) |
| Production deployment | [docs/deployment/production.md](docs/deployment/production.md) |
| End-to-end QA guide | [docs/testing/e2e-guide.md](docs/testing/e2e-guide.md) |
| Requirements & status | [docs/requirements.md](docs/requirements.md) |

---

## 🗺 Roadmap

```mermaid
timeline
    title LeadBox milestones
    Foundation : M1 Monorepo : M2 Database (24 schemas) : M3 Auth : M4 RBAC & tenancy
    CRM core : M5 Orgs & teams : M6 Leads & pipeline : M7 WhatsApp : M8 Customers : M9 Deals
    Operations : M10 Tasks & reminders : M11 Analytics : M12 Billing
    Platform : M13 Templates : M14 Attachments : M15 Audit log : M16 Jobs & email : M17 Production deploy
    AI : Lead intent scoring : Eval set & baseline : Chat lead extractor : Assistant with tools
```

**Next up** (from [docs/requirements.md](docs/requirements.md)): lead detail page, real email delivery, forgot-password UI, website form capture, payments, rate limiting, backups, S3 storage, real-time updates, and a Claude eval run on real conversations.

---

## 📜 License

Private. All rights reserved.
