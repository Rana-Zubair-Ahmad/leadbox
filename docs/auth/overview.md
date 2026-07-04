# LeadBox Authentication (Milestone 3)

JWT-based authentication with Redis-backed refresh tokens, password reset, and email verification stubs.

## Flow

```mermaid
sequenceDiagram
    participant Web
    participant API
    participant Redis
    participant MongoDB

    Web->>API: POST /auth/register
    API->>MongoDB: Create org + user
    API->>Redis: Store refresh token
    API-->>Web: accessToken (JSON) + refresh cookie

    Web->>API: GET /auth/me (Bearer token)
    API-->>Web: AuthUser

    Web->>API: POST /auth/refresh (cookie)
    API->>Redis: Validate + rotate token
    API-->>Web: New accessToken + refresh cookie
```

## Endpoints

| Method | URL | Auth | Description |
|--------|-----|------|-------------|
| POST | `/auth/register` | None | Create org + admin user |
| POST | `/auth/login` | None | Login with email/password |
| POST | `/auth/refresh` | Cookie | Rotate refresh token |
| POST | `/auth/logout` | Cookie | Revoke refresh token |
| GET | `/auth/me` | Bearer | Current user profile |
| POST | `/auth/forgot-password` | None | Send reset email (dev: logs URL) |
| POST | `/auth/reset-password` | None | Reset with token |
| POST | `/auth/verify-email` | None | Verify email with token |

## Token strategy

| Token | Storage | Lifetime | Purpose |
|-------|---------|----------|---------|
| Access token | JSON response → Zustand | 15 min | API authorization header |
| Refresh token | httpOnly cookie | 7 days | Silent re-auth via `/auth/refresh` |
| Reset token | Redis | 1 hour | Password reset flow |
| Verify token | Redis | 24 hours | Email verification |

## Security notes

- Passwords hashed with **bcrypt** (12 rounds)
- Refresh tokens stored in **Redis**, rotated on each refresh
- Reset/verify tokens are single-use and deleted after success
- Email delivery is stubbed in dev (logged to API console) — real provider in M10

## Demo credentials (when `SEED_DATABASE=true`)

```
Email:    admin@demo-company.com
Password: Password123!
Org slug: demo-company
```

## Environment variables

```env
JWT_SECRET=your-secret-min-32-chars
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
WEB_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3000
```

## Frontend routes

| Route | Description |
|-------|-------------|
| `/register` | Create account + organization |
| `/login` | Sign in |
| `/dashboard/*` | Protected (AuthGuard) |
