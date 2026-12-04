# Local Development Setup

## Prerequisites

- **Node.js** 20+
- **pnpm** 10+ (`corepack enable && corepack prepare pnpm@10.12.1 --activate`)
- **Docker Desktop** (for MongoDB and Redis)

## Quick Start (Recommended: Docker)

### 1. Clone and install

```bash
cd leadbox
cp .env.example .env
pnpm install
```

### 2. Start infrastructure + apps with Docker

```bash
docker compose -f infra/docker/docker-compose.dev.yml up --build
```

| Service | URL |
|---------|-----|
| Web (Next.js) | http://localhost:3000 |
| API (NestJS) | http://localhost:3001 |
| Swagger docs | http://localhost:3001/api/docs |
| Health check | http://localhost:3001/api/v1/health |
| MongoDB | localhost:27017 |
| Redis | localhost:6379 |

### 3. Verify

Open http://localhost:3000 — the landing page shows an API status badge (green = healthy).

```bash
curl http://localhost:3001/api/v1/health
```

### 4. Seed demo data (optional)

Set `SEED_DATABASE=true` in `.env` and restart the API to create a demo organization with sample leads.

Expected health response:

```json
{
  "status": "ok",
  "db": "up",
  "redis": "up",
  "timestamp": "2026-07-01T...",
  "version": "0.1.0"
}
```

---

## Alternative: Local Development (without Docker for apps)

Run MongoDB and Redis via Docker, but run apps locally for faster hot reload:

```bash
# Terminal 1 — infrastructure only
docker compose -f infra/docker/docker-compose.dev.yml up mongodb redis

# Terminal 2 — build shared packages and start all apps
pnpm install
pnpm build --filter=@leadbox/shared
pnpm dev
```

When running apps locally, `pnpm dev` uses cwd `apps/api` — the API loads `.env` from the monorepo root automatically. For local connections use:

```env
MONGODB_URI=mongodb://localhost:27017/leadbox
REDIS_URL=redis://localhost:6379
NEXT_PUBLIC_API_URL=http://localhost:3001
SEED_DATABASE=true
```

`SEED_DATABASE=true` creates the demo login (`admin@demo-company.com` / `Password123!`). Restart the API after changing this value.

---

## Running Tests

```bash
# All packages
pnpm test

# API only
pnpm --filter @leadbox/api test

# Web only
pnpm --filter @leadbox/web test
```

For a full manual product walkthrough (Admin CRM path, roles, WhatsApp, billing), see [../testing/e2e-guide.md](../testing/e2e-guide.md).

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `ECONNREFUSED` on health check | Ensure MongoDB and Redis containers are running |
| Port 3000/3001 in use | Stop other services or change ports in `.env` |
| `pnpm` not found | Run `corepack enable` |
| Shared types not found | Run `pnpm build --filter=@leadbox/shared` |

---

## Environment Variables

See `.env.example` for the full list. Key variables for M1:

| Variable | Purpose |
|----------|---------|
| `MONGODB_URI` | MongoDB connection string |
| `REDIS_URL` | Redis connection string |
| `API_PORT` | NestJS server port (default 3001) |
| `NEXT_PUBLIC_API_URL` | API URL for frontend |
| `LOG_LEVEL` | Pino log level (`debug`, `info`, `warn`) |
| `SEED_DATABASE` | Set `true` to seed demo org on startup (dev only) |
