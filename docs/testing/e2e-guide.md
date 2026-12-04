# LeadBox — Complete Testing Guide

Everything needed to check that LeadBox works: automated checks, an API smoke
script, a step-by-step manual walkthrough of every screen, role and security
checks, mobile checks, and a release checklist.

**Time needed:** ~5 min for §3–§4 (automated), ~45 min for the full manual pass.

| Section | What it covers |
|---------|----------------|
| [1. Prerequisites](#1-prerequisites) | Tools and ports |
| [2. Start the stack](#2-start-the-stack) | Mongo + Redis + API + web |
| [3. Automated checks](#3-automated-checks) | Lint, typecheck, unit tests, build |
| [4. API smoke script](#4-api-smoke-script) | 30 end-to-end API checks in one command |
| [5. Logins](#5-logins) | Demo admin and seeded data |
| [6. Manual walkthrough (Admin)](#6-manual-walkthrough-admin) | Every screen, A–J |
| [7. Roles](#7-roles-manager-and-member) | Manager / Member permissions |
| [8. Security checks](#8-security-checks) | Tenant isolation, auth, validation |
| [9. Mobile & responsive](#9-mobile--responsive) | Phone and desktop layouts |
| [10. API-only features](#10-api-only-features) | Attachments, Swagger |
| [11. Production compose](#11-production-compose-optional) | M17 packaging |
| [12. Troubleshooting](#12-troubleshooting) | Common problems |
| [13. Release checklist](#13-release-checklist) | Pass criteria |

---

## 1. Prerequisites

- Node.js 20+ and pnpm 10+
- Docker Desktop (running)
- `jq` and `curl` (for §4): `brew install jq`
- Free ports: `3000` (web), `3001` (API), `27017` (MongoDB), `6379` (Redis)

> **Port 27017 already in use?** If you have a Homebrew MongoDB running
> (`brew services list`), either stop it (`brew services stop mongodb-community`)
> or skip the Docker `mongodb` service — the API will use whichever one answers
> on `localhost:27017`.

---

## 2. Start the stack

```bash
cd leadbox
cp .env.example .env
```

In `.env`, make sure these are set:

```env
SEED_DATABASE=true
WHATSAPP_DEV_MODE=true
MONGODB_URI=mongodb://localhost:27017/leadbox
REDIS_URL=redis://localhost:6379
NEXT_PUBLIC_API_URL=http://localhost:3001
JWT_SECRET=change-me-in-production-use-32-chars-min
```

**Recommended — infra in Docker, apps with hot reload:**

```bash
docker compose -f infra/docker/docker-compose.dev.yml up -d mongodb redis
pnpm install
pnpm dev
```

**Or — everything in Docker:**

```bash
pnpm install
docker compose -f infra/docker/docker-compose.dev.yml up --build
```

| Service | URL |
|---------|-----|
| Web | http://localhost:3000 |
| API | http://localhost:3001 |
| Swagger | http://localhost:3001/api/docs |
| Health | http://localhost:3001/api/v1/health |

Check it is up:

```bash
curl -s http://localhost:3001/api/v1/health | jq
```

Expect `"status": "ok"`, `"db": "up"`, `"redis": "up"`. The landing page at
http://localhost:3000 should show a green API badge.

### Fresh seed

To start over with clean demo data:

```bash
docker compose -f infra/docker/docker-compose.dev.yml down -v
docker compose -f infra/docker/docker-compose.dev.yml up -d mongodb redis
pnpm dev   # SEED_DATABASE=true re-seeds on API start
```

Existing demo orgs are also backfilled (analytics samples + templates) each time the seed runs.

---

## 3. Automated checks

Run from the repo root:

```bash
pnpm lint
```

```bash
pnpm test
```

```bash
pnpm --filter @leadbox/web exec tsc --noEmit
```

```bash
pnpm build
```

| Check | Expected |
|-------|----------|
| `pnpm lint` | 4/4 tasks successful (warnings are OK, errors are not) |
| `pnpm test` | 74 API tests + 2 web tests pass |
| `tsc --noEmit` | No output |
| `pnpm build` | 3/3 tasks successful; 16 web routes listed |

> ⚠️ **Don't run `pnpm build` while `pnpm dev` is running.** Both write to
> `apps/web/.next`, so the dev server starts returning 404s for its JS chunks
> and pages hang on "Checking authentication…". If that happens: stop
> `pnpm dev`, run `rm -rf apps/web/.next`, start `pnpm dev` again. Use
> `tsc --noEmit` for type checks while developing.

---

## 4. API smoke script

With the stack running:

```bash
./scripts/smoke-test.sh
```

It registers a brand-new organization and runs 30 checks through the real API:
auth → leads → notes → tasks → WhatsApp simulate → convert lead to customer +
deal → analytics / billing / templates / audit / users / roles → tenant
isolation → unauthenticated rejection.

Expected last line: **`All 30 checks passed`** (exit code 0). Any `✗` line shows
the endpoint, the status it got, and the status it expected; the script exits 1.

Point it at another API with `./scripts/smoke-test.sh https://staging.example.com/api/v1`.

---

## 5. Logins

### Demo admin (created by the seed)

| Field | Value |
|-------|-------|
| Email | `admin@demo-company.com` |
| Password | `Password123!` |
| Org | Demo Company (`demo-company`) |

Seeded data you should see: **7 leads** (Ahmed, Ayesha, Bilal, Fatima, Hassan,
Omar, Sara), **4 customers**, **4 deals**, **2 templates**, and a Sales pipeline
with stages New → Contacted → Qualified → Proposal → Won / Lost.

### Your own test org

Register at `/register`. Rules:
- First and last name: **at least 2 characters**
- Password: **8+ characters with uppercase, lowercase and a number**
- Email must be unused

A new org starts empty (zeros everywhere) with a default pipeline, an Admin role
and a 14-day trial.

---

## 6. Manual walkthrough (Admin)

Log in as the demo admin and work through A–J. Tick each box.

### A. Landing, login, logout

- [ ] http://localhost:3000 loads; API badge is green
- [ ] Wrong password on `/login` shows an error and does not log in
- [ ] Correct login lands on `/dashboard`
- [ ] Refresh the page — you stay logged in
- [ ] Visiting `/dashboard` while logged out sends you to `/login`

### B. Dashboard home — `/dashboard`

- [ ] **Leads** cards: Total 7, Open Pipeline, Won This Month, Overdue
- [ ] **Deals** cards show pipeline value
- [ ] **Tasks** cards load
- [ ] Header title reads "Dashboard"; sidebar item is highlighted

### C. Leads board — `/dashboard/leads`

- [ ] Kanban columns appear with counts
- [ ] Seeded leads appear across stages
- [ ] **New lead** → fill name/phone/source → appears in **New**
- [ ] **Drag** a lead to another stage → still there after refresh
- [ ] Unconverted lead shows **Convert to customer**
- [ ] Convert (with "create deal" on) → customer + deal created; lead is marked converted
- [ ] Converted lead no longer shows Convert

### D. Customers — `/dashboard/customers`

- [ ] List shows seeded and converted customers
- [ ] Search by name filters the list
- [ ] Open a customer → contacts shown
- [ ] **Add contact** → appears in contacts
- [ ] **Create customer** from the form works

### E. Deals — `/dashboard/deals`

- [ ] Deal board loads with open/won/lost deals
- [ ] **New deal** (pick customer, stage, value) → appears on board
- [ ] Drag an open deal to another stage → persists
- [ ] **Mark won** → customer lifetime value and metrics update
- [ ] **Mark lost** with a reason → shows under Lost and in Analytics lost reasons

### F. Tasks, reminders, notifications — `/dashboard/tasks`

- [ ] **Tasks** tab: create a task assigned to yourself with a due date
- [ ] Complete it → status updates (and lead timeline if linked)
- [ ] Filters Open / Overdue work
- [ ] **Reminders**: schedule one ~1 minute ahead
- [ ] Within **60–90 seconds** (BullMQ worker runs every 60s) a notification appears
- [ ] **Notifications**: mark one read; **mark all read** clears the count

### G. WhatsApp — `/dashboard/messages`

Requires `WHATSAPP_DEV_MODE=true`.

- [ ] Inbox loads without real Meta credentials
- [ ] **Connect** panel (Admin/Manager): save `dev` token and phone details
- [ ] Once connected, the **Dev: simulate inbound message** box appears
- [ ] Simulate a message from a new number → a new conversation appears with an unread badge
- [ ] A new lead with source **whatsapp** appears on the Leads board
- [ ] Open the thread → send a reply → outbound message shows in the chat
- [ ] The lead's activities include `message.received` / `message.sent`

### H. Analytics — `/dashboard/analytics`

- [ ] KPI cards are non-zero for the demo org (e.g. 7 leads, 57.1% conversion)
- [ ] 30-day trends render
- [ ] Toggle **Lead funnel** / **Deal funnel** → bars per stage
- [ ] Conversion panel shows rates and average days
- [ ] By-source and lost-reason breakdowns are filled

### I. Billing — `/dashboard/billing`

- [ ] Current plan shows Free Trial, seats used / 5, days left
- [ ] Plan cards: Free Trial, Starter ($29), Growth ($79), Business
- [ ] Select **Starter** → an open invoice is created
- [ ] **Mark paid** → invoice status becomes Paid
- [ ] **Cancel** → **Reactivate** works

### J. Settings — `/dashboard/settings`

| Tab | Checks |
|-----|--------|
| Organization | [ ] Name, timezone and slug load; save a harmless edit; it persists after refresh |
| Teams | [ ] Sales team listed; create and delete a team |
| Users | [ ] Admin listed; **Invite** a user with the Member role |
| Roles | [ ] Admin / Manager / Member listed; create a custom role (optional) |
| Templates | [ ] Seeded WhatsApp + email templates; create one using `{{name}}` |
| Audit | [ ] Your earlier create/update actions appear |

### K. Invitation flow

1. In **Users**, invite `member@example.test` as **Member**
2. In the API console, find the line `[DEV EMAIL] Invitation … /accept-invite?token=…`
3. Open that URL → set a password (8+ chars, upper + lower + number)
4. Log in as the new member and continue with §7

---

## 7. Roles (Manager and Member)

Log in as each role (invite them via §6 K) and confirm:

### Manager

| Area | Expected |
|------|----------|
| Leads / Customers / Deals / Tasks | Full day-to-day use |
| WhatsApp connect | Allowed |
| Billing | View only; cannot change plan |
| Templates / Audit | Allowed |

### Member

| Area | Expected |
|------|----------|
| Leads | View, move, create; **no Convert** button |
| Customers | Read only |
| Deals | Read only (drag fails with a permission error — expected) |
| Tasks | Can create (assignee defaults to self) |
| WhatsApp | Inbox and chat work; connect panel hidden |
| Analytics | Can view |
| Billing | No write access |
| Settings | No users / roles / billing admin |

---

## 8. Security checks

The smoke script (§4) covers the first two automatically.

- [ ] **Tenant isolation:** a user from org B gets **404** for a lead ID from org A
- [ ] **No token:** `curl -i http://localhost:3001/api/v1/leads` → **401**
- [ ] **Expired/garbage token:** `-H "Authorization: Bearer abc"` → **401**
- [ ] **Validation:** registering with a 1-character first name or weak password → **400** with a clear message
- [ ] **Permissions:** as Member, `PATCH /api/v1/deals/:id/stage` → **403**
- [ ] **Logout:** after logging out, the refresh cookie no longer issues new tokens (`POST /auth/refresh` → 401)

---

## 9. Mobile & responsive

In Chrome DevTools, toggle device mode (⌘⇧M) and pick **iPhone 12/13** (390px)
or set 375px wide. Check each dashboard page.

- [ ] Sidebar is hidden; header shows a **☰** menu button and the page title
- [ ] ☰ opens a slide-out menu; current page is highlighted
- [ ] Menu closes on: tapping a link, the **✕**, the dark backdrop, or **Escape**
- [ ] **No page scrolls sideways** (the page itself never moves left/right)
- [ ] Leads and Deals boards scroll sideways **inside** the board only
- [ ] WhatsApp: list shows first → tapping a conversation opens it full width → **All conversations** goes back
- [ ] Settings tabs wrap onto two lines without overflowing
- [ ] Forms (login, register, new lead) are usable without zooming

Quick automated overflow check — paste in the DevTools console on any page at phone width:

```js
document.documentElement.scrollWidth - window.innerWidth   // expect 0
```

Then back on desktop (≥ 768px):

- [ ] Sidebar is always visible and stays put while scrolling
- [ ] No ☰ button
- [ ] WhatsApp list and chat sit side by side

---

## 10. API-only features

### Swagger

1. Open http://localhost:3001/api/docs
2. Run `POST /api/v1/auth/login` with the demo credentials
3. Copy `tokens.accessToken` → **Authorize** → `Bearer <token>`
4. Try `GET /leads/metrics`, `/analytics/overview`, `/billing/subscription`,
   `/templates`, `/audit-logs`, `/notifications/unread-count`

### Getting a token in the shell

```bash
TOKEN=$(curl -s -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@demo-company.com","password":"Password123!"}' | jq -r .tokens.accessToken)
```

### Attachments (no UI yet)

```bash
LEAD_ID=$(curl -s "http://localhost:3001/api/v1/leads?limit=1" -H "Authorization: Bearer $TOKEN" | jq -r '.items[0].id')
```

```bash
curl -s -X POST "http://localhost:3001/api/v1/leads/$LEAD_ID/attachments" \
  -H "Authorization: Bearer $TOKEN" -F "file=@./README.md" | jq
```

```bash
curl -s "http://localhost:3001/api/v1/leads/$LEAD_ID/attachments" -H "Authorization: Bearer $TOKEN" | jq
```

- [ ] Upload returns `key`, `filename`, `mimeType`, `sizeBytes`
- [ ] List shows the file
- [ ] `GET .../attachments/download?key=<url-encoded key>` returns the file contents
- [ ] `DELETE .../attachments?key=<url-encoded key>` returns **204**

### Simulating WhatsApp from the shell

```bash
curl -s -X POST http://localhost:3001/api/v1/whatsapp/dev/simulate-inbound \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"from":"+923339998877","body":"Hi, price?","contactName":"Sara"}' | jq
```

Fields are `from` (8+ chars), `body` (the message text) and optional `contactName`.

---

## 11. Production compose (optional)

Only needed to validate the M17 packaging:

```bash
export JWT_SECRET="$(openssl rand -hex 32)"
export CORS_ORIGIN=http://localhost
export WEB_URL=http://localhost
export NEXT_PUBLIC_API_URL=http://localhost/api
docker compose -f infra/docker/docker-compose.prod.yml up --build -d
```

- [ ] http://localhost serves the web app
- [ ] http://localhost/api/v1/health returns OK

See [production.md](../deployment/production.md).

---

## 12. Troubleshooting

| Symptom | Fix |
|---------|-----|
| Pages stuck on "Checking authentication…", console shows 404s for `/_next/static/chunks/…` | `pnpm build` overwrote the dev build. Stop `pnpm dev`, `rm -rf apps/web/.next`, restart |
| `docker` commands fail: "failed to connect to the docker API" | Start Docker Desktop and wait until it says running |
| Health shows `db` or `redis` down | Start the containers: `docker compose -f infra/docker/docker-compose.dev.yml up -d mongodb redis` |
| Port 27017 / 6379 / 3000 / 3001 in use | Stop old `pnpm dev`, old containers, or a Homebrew `mongod` / `redis` |
| Register returns 400 | Names need 2+ characters; password needs 8+ chars with upper, lower and a number |
| Login works but Billing / Templates / Audit return 403 | Restart the API with `SEED_DATABASE=true`, then log out and back in |
| Analytics all zeros | Normal for a new org. For the demo org, confirm the seed ran (API log: "Seeding database…") |
| Simulate inbound returns 400 | Use `body` for the message text (not `text`) and `contactName` (not `name`) |
| Simulate box not visible in the UI | Connect WhatsApp first (any `dev` values) — the box only shows once connected, in development |
| Reminders never notify | Redis must be up; wait 60–90 s for the BullMQ worker |
| Invite email missing | Look for `[DEV EMAIL]` in the API console (`EMAIL_PROVIDER=console`) |
| `pnpm lint` crashes with "module is not defined in ES module scope" | You're on an old commit; pull — the ESLint flat-config migration fixes it |

---

## 13. Release checklist

Mark a build **ready** when all of these pass:

- [ ] Health OK with Mongo + Redis up
- [ ] `pnpm lint`, `pnpm test`, `pnpm build` pass (§3)
- [ ] `./scripts/smoke-test.sh` → All 30 checks passed (§4)
- [ ] Admin walkthrough §6 A–K completed with no blockers
- [ ] Convert lead → customer + deal works
- [ ] WhatsApp simulate + reply works in dev mode
- [ ] Analytics shows funnel and source data for the demo org
- [ ] Billing plan change + mark paid works
- [ ] Reminder → notification arrives
- [ ] Manager and Member permissions match §7
- [ ] Security checks §8 pass
- [ ] Mobile checks §9 pass at 375px and desktop is unchanged

---

## Related docs

- [Local setup](../deployment/local-setup.md) · [Production deploy](../deployment/production.md)
- [Auth](../auth/overview.md) · [RBAC](../rbac/overview.md) · [Organizations](../organizations/overview.md)
- [Leads](../leads/overview.md) · [Customers](../customers/overview.md) · [Deals](../deals/overview.md)
- [Tasks](../tasks/overview.md) · [WhatsApp](../whatsapp/overview.md) · [Analytics](../analytics/overview.md)
- [Billing](../billing/overview.md) · [Platform (templates / attachments / audit / jobs)](../platform/overview.md)
