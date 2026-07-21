# Production Deployment (Milestone 17)

## Local production stack

```bash
export JWT_SECRET="$(openssl rand -hex 32)"
export CORS_ORIGIN=http://localhost
export WEB_URL=http://localhost
export NEXT_PUBLIC_API_URL=http://localhost/api

docker compose -f infra/docker/docker-compose.prod.yml up --build -d
```

Services:

| Service | Role |
|---------|------|
| `mongodb` | Data store |
| `redis` | Cache + BullMQ |
| `api` | NestJS (compiled) |
| `web` | Next.js standalone |
| `nginx` | Reverse proxy on `:80` |

API is available at `http://localhost/api/v1`, Swagger at `http://localhost/api/docs`.

## CI

GitHub Actions (`.github/workflows/ci.yml`) installs, lints, tests, and builds on push/PR to `main`/`develop` with MongoDB + Redis services.

## Cloud notes

- Point a load balancer / Cloudflare to the nginx (or platform) entrypoint
- Set strong `JWT_SECRET`, disable `SEED_DATABASE` in production
- Mount a persistent volume for `UPLOAD_DIR` / `uploads_data`
- Configure `EMAIL_PROVIDER=smtp` with real SMTP credentials for invites/resets
