# LeadBox — Complete End-to-End Testing Guide

Step-by-step manual QA for the full CRM flow (M1–M17). Use this after a fresh seed so every screen has sample data.

## 1. Prerequisites

- Node.js 20+, pnpm 10+, Docker Desktop
- Ports free: `3000` (web), `3001` (API), `27017` (MongoDB), `6379` (Redis)

## 2. Start the stack

```bash
cd leadbox
cp .env.example .env
```

In `.env`, set at least:

```env
SEED_DATABASE=true
WHATSAPP_DEV_MODE=true
MONGODB_URI=mongodb://localhost:27017/leadbox
REDIS_URL=redis://localhost:6379
NEXT_PUBLIC_API_URL=http://localhost:3001
JWT_SECRET=change-me-in-production-use-32-chars-min
```

**Recommended (apps + infra via Docker):**

```bash
pnpm install
docker compose -f infra/docker/docker-compose.dev.yml up --build
```

**Or (hot reload):**

```bash
docker compose -f infra/docker/docker-compose.dev.yml up mongodb redis
pnpm install
pnpm build --filter=@leadbox/shared
pnpm dev
```

| Service | URL |
|---------|-----|
| Web | http://localhost:3000 |
| API | http://localhost:3001 |
| Swagger | http://localhost:3001/api/docs |
| Health | http://localhost:3001/api/v1/health |

### Fresh seed tip

If you already have an old demo org without later-milestone data:

```bash
# Stop containers, wipe Mongo volume, restart with SEED_DATABASE=true
docker compose -f infra/docker/docker-compose.dev.yml down -v
docker compose -f infra/docker/docker-compose.dev.yml up --build
```

Existing demo orgs are also backfilled (analytics samples + templates) when seed runs again.

---

## 3. Smoke checks (before UI)

```bash
curl -s http://localhost:3001/api/v1/health | jq
```

Expect `"status":"ok"`, `"db":"up"`, `"redis":"up"`.

Open http://localhost:3000 — landing page API badge should be green.

---

## 4. Demo login

| Field | Value |
|-------|--------|
| Email | `admin@demo-company.com` |
| Password | `Password123!` |
| Org | Demo Company (`demo-company`) |

1. Go to http://localhost:3000/login  
2. Sign in  
3. You should land on `/dashboard`

**If permissions look stale** (missing Billing / Templates / Audit): log out, restart API with `SEED_DATABASE=true`, log in again (demo roles get permission keys refreshed).

---

## 5. Happy-path CRM flow (Admin)

Follow this sequence once as Admin. Check each box as you go.

### A. Dashboard home — `/dashboard`

- [ ] **Leads** metrics cards load (not all `—`)
- [ ] **Deals** metrics load (open pipeline / value)
- [ ] **Tasks** metrics load

### B. Leads board — `/dashboard/leads`

- [ ] Kanban columns appear (New → … → Won/Lost)
- [ ] Seed leads visible across stages (Ahmed, Sara, Omar, etc.)
- [ ] **Create lead** — fill name/phone/source → appears in New
- [ ] **Drag** a lead to another stage → stays after refresh
- [ ] Open a lead that is **not** converted → **Convert** is visible
- [ ] Convert → creates customer (+ optional deal) → lead marked converted
- [ ] Converted lead no longer shows Convert

### C. Customers — `/dashboard/customers`

- [ ] List shows seeded/converted customers
- [ ] Search by name works
- [ ] Open detail → see contacts
- [ ] **Add contact** on a customer → appears as contact row
- [ ] **Create customer** from empty form works

### D. Deals — `/dashboard/deals`

- [ ] Deal Kanban loads with open/won/lost deals
- [ ] **Create deal** (pick customer, stage, value)
- [ ] Drag open deal to another stage
- [ ] **Mark won** → customer LTV / metrics update
- [ ] **Mark lost** with reason → appears under Lost / Analytics lost reasons

### E. Tasks & reminders — `/dashboard/tasks`

- [ ] **Tasks** tab — create task (assign to self), set due date
- [ ] Complete a task → status updates; lead activity if linked
- [ ] Filter Open / Overdue works
- [ ] **Reminders** — schedule one 1–2 minutes ahead
- [ ] Wait ~1–2 min (BullMQ runs every 60s) **or** refresh reminders/notifications
- [ ] **Notifications** — reminder appears; mark read / mark all read

### F. WhatsApp — `/dashboard/messages`

With `WHATSAPP_DEV_MODE=true`:

- [ ] Inbox loads (even without Meta credentials)
- [ ] **Connect** panel (Admin/Manager): save `dev` token / phone settings if prompted
- [ ] **Simulate inbound** — phone + body → conversation/thread created
- [ ] Open thread → send reply → outbound message shows in chat
- [ ] Related lead gets `message.received` / `message.sent` activity (if you inspect lead timeline via API or convert flow)

### G. Analytics — `/dashboard/analytics`

- [ ] KPI cards show non-zero totals after seed
- [ ] 30-day trends chart renders
- [ ] Toggle **Lead funnel** / **Deal funnel** — bars per stage
- [ ] Conversion panel shows rates / avg days
- [ ] By source + lost reasons populate from seed

### H. Billing — `/dashboard/billing`

- [ ] Current plan shows (Trial / seats used)
- [ ] Plan cards: Trial, Starter, Growth, Business
- [ ] Select **Starter** → invoice created (open)
- [ ] **Mark paid** on invoice → status Paid
- [ ] Cancel → Reactivate works

### I. Settings — `/dashboard/settings`

| Tab | Checks |
|-----|--------|
| Organization | [ ] Name/timezone load; save a harmless edit |
| Teams | [ ] Sales team listed; create/delete team (optional) |
| Users | [ ] Admin listed; **Invite** user with Member role |
| Roles | [ ] Admin / Manager / Member listed |
| Templates | [ ] Seeded WhatsApp + Email templates; create one with `{{name}}`; delete optional |
| Audit | [ ] Recent create/update events after earlier actions |

### J. Invitation flow (optional but recommended)

1. In Users, invite `member@example.com` as **Member**
2. Check API logs for `[DEV EMAIL] Invitation … /accept-invite?token=…`
3. Open the invite URL → set password meeting rules (`Password123!` style)
4. Log in as the new member → continue **§6 Member smoke**

---

## 6. Role smoke tests

### Manager (invite or assign Manager role)

| Area | Expect |
|------|--------|
| Leads / Customers / Deals / Tasks | Full day-to-day use |
| WhatsApp connect | Can connect (`integrations:*`) |
| Billing | Can **view**; cannot change plan if lacking `billing:write` (Manager has read only) |
| Audit / Templates | Can use |

### Member

| Area | Expect |
|------|--------|
| Leads | Can view/move/create; **no Convert** button |
| Customers | Read |
| Deals | Read; drag may error (no `deals:write`) — OK |
| Tasks | Can create (assignee defaults to self) |
| WhatsApp | Inbox/chat works; connect panel hidden/unavailable |
| Analytics | Can view |
| Billing | Sidebar may show; page/API should deny write (and often read) |
| Settings | Limited; no users/roles/billing admin |

---

## 7. Registration flow (optional)

1. Log out → `/register`
2. Create a **new** org (unique email)
3. Confirm default pipeline exists on Leads
4. Confirm trial subscription on Billing
5. Confirm Admin role permissions include templates/audit/billing

---

## 8. API / Swagger spot checks (optional)

1. Open http://localhost:3001/api/docs  
2. `POST /api/v1/auth/login` with demo credentials  
3. Authorize with Bearer access token  
4. Hit:
   - `GET /leads/metrics`
   - `GET /analytics/overview`
   - `GET /billing/subscription`
   - `GET /templates`
   - `GET /audit-logs`
   - `GET /notifications/unread-count`

---

## 9. Attachments (API-only today)

No dashboard UI yet. With a lead id and token:

```bash
TOKEN="<access_token>"
LEAD_ID="<lead_id>"

curl -s -X POST "http://localhost:3001/api/v1/leads/$LEAD_ID/attachments" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@./README.md"

curl -s "http://localhost:3001/api/v1/leads/$LEAD_ID/attachments" \
  -H "Authorization: Bearer $TOKEN"
```

- [ ] Upload returns key/filename  
- [ ] List shows attachment  
- [ ] Download via `GET .../attachments/download?key=...`  
- [ ] Delete via `DELETE .../attachments?key=...`

---

## 10. Production compose (optional)

Only if validating M17 packaging (not required for feature QA):

```bash
export JWT_SECRET="$(openssl rand -hex 32)"
export CORS_ORIGIN=http://localhost
export WEB_URL=http://localhost
export NEXT_PUBLIC_API_URL=http://localhost/api
docker compose -f infra/docker/docker-compose.prod.yml up --build -d
```

- [ ] http://localhost serves web  
- [ ] http://localhost/api/v1/health OK  

See [production.md](./deployment/production.md).

---

## 11. Automated tests

```bash
pnpm build
pnpm test
```

Expect all packages green (API unit/e2e suites + web landing tests).

---

## 12. Troubleshooting

| Symptom | Fix |
|---------|-----|
| Login works but Billing/Templates/Audit 403 | Restart API with `SEED_DATABASE=true`, log out/in |
| Analytics all zeros | Confirm seed backfill; check Mongo has multi-stage leads; restart after latest code |
| WhatsApp page errors for Member | Use latest code (inbox no longer requires `integrations:read`) |
| Reminders never notify | Ensure Redis up; wait 60s for BullMQ; or refresh Tasks → Notifications |
| Health `db`/`redis` down | Start `mongodb` + `redis` containers |
| Invite email missing | Check API console for `[DEV EMAIL]` lines (`EMAIL_PROVIDER=console`) |
| Accept-invite rejected | Password needs upper + lower + number, min 8 chars |
| Port in use | Stop old `pnpm dev` / Docker containers |

---

## 13. Pass criteria (release checklist)

Mark the build **ready** when:

- [ ] Health OK with Mongo + Redis  
- [ ] Admin completes §5 A–I without blockers  
- [ ] Convert lead → customer (+ deal) works  
- [ ] WhatsApp simulate + reply works in dev mode  
- [ ] Analytics shows funnel/source data after seed  
- [ ] Billing plan change + mark paid works  
- [ ] Reminder → notification delivers  
- [ ] Member smoke (§6) matches expected permissions  
- [ ] `pnpm build` and `pnpm test` pass  

---

## Related docs

- [Local setup](./deployment/local-setup.md)
- [Auth](./auth/overview.md) · [Leads](./leads/overview.md) · [Customers](./customers/overview.md) · [Deals](./deals/overview.md)
- [Tasks](./tasks/overview.md) · [WhatsApp](./whatsapp/overview.md) · [Analytics](./analytics/overview.md)
- [Billing](./billing/overview.md) · [Platform (templates/attachments/audit/jobs)](./platform/overview.md)
- [Production deploy](./deployment/production.md)
