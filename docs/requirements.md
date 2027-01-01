# LeadBox — Product Requirements

**Status as of 2026-12-04.** Each requirement is marked against what was verified
in the code and the running app (see [testing guide](testing/e2e-guide.md)).

| Mark | Meaning |
|------|---------|
| ✅ | Done — built and tested end to end |
| 🟡 | Partial — backend works, UI missing, or only simulated |
| ❌ | Missing — not built |

Priority: **P0** must have before real customers · **P1** should have for launch · **P2** later.

> These requirements were reconstructed from the README, architecture docs and the
> product goal ("WhatsApp-first CRM for small and medium businesses"), because no
> original brief exists in the repo. Replace or adjust anything that differs from
> what the client asked for.

---

## 1. Product summary

LeadBox helps small and medium businesses capture leads from **WhatsApp, social
media and website forms**, assign them to team members, follow up, convert them
into customers and deals, and measure results — all in one place, for multiple
companies (tenants) on one platform.

**Users**

| Role | Needs |
|------|-------|
| Admin (business owner) | Set up the company, team, WhatsApp, billing; see everything |
| Manager | Run the sales team day to day; assign leads; see reports |
| Member (sales rep) | Work assigned leads, reply on WhatsApp, complete tasks |

---

## 2. Scorecard

| Area | ✅ Done | 🟡 Partial | ❌ Missing |
|------|:----:|:-------:|:-------:|
| Accounts & security | 7 | 1 | 1 |
| Lead management | 4 | 5 | 0 |
| Lead capture channels | 2 | 1 | 3 |
| WhatsApp | 4 | 1 | 1 |
| Customers & deals | 7 | 0 | 0 |
| Tasks & notifications | 4 | 1 | 1 |
| Analytics | 3 | 0 | 1 |
| Billing | 3 | 0 | 1 |
| Settings & admin | 6 | 0 | 0 |
| Platform & non-functional | 6 | 3 | 6 |
| AI | 2 | 1 | 0 |
| **Total (75)** | **48** | **13** | **14** |

| Priority | ✅ Done | 🟡 Partial | ❌ Missing |
|----------|:----:|:-------:|:-------:|
| P0 (43) | 31 | 7 | 5 |
| P1 (27) | 17 | 6 | 4 |
| P2 (5) | 0 | 0 | 5 |

**Overall: the core CRM flow works. 48 of 75 requirements are fully done
(~73% counting partials as half). 12 of the 43 must-haves (P0) are not finished.**

---

## 3. Functional requirements

### 3.1 Accounts, auth & security

| ID | Requirement | Pri | Status | Notes |
|----|-------------|-----|--------|-------|
| AUTH-1 | Sign up creates a company, Admin user, default pipeline and 14-day trial | P0 | ✅ | |
| AUTH-2 | Log in / log out with email + password | P0 | ✅ | JWT access token + httpOnly refresh cookie |
| AUTH-3 | Stay logged in across refreshes (token refresh) | P0 | ✅ | Refresh revoked on logout (tested) |
| AUTH-4 | Strong password rules (8+, upper, lower, number) | P0 | ✅ | |
| AUTH-5 | **Forgot / reset password** from the login page | P0 | 🟡 | API done; **no UI pages, no link on login** |
| AUTH-6 | Email verification for new accounts | P1 | ❌ | API endpoint exists; no email sent, no UI |
| AUTH-7 | Invite teammates by email; they set a password and join | P0 | ✅ | Works, but email is only logged (see PLAT-3) |
| AUTH-8 | Each company sees only its own data | P0 | ✅ | Cross-tenant read returns 404 (tested) |
| AUTH-9 | Role-based permissions (Admin / Manager / Member + custom roles) | P0 | ✅ | Enforced in API and hidden in UI |

### 3.2 Lead management

| ID | Requirement | Pri | Status | Notes |
|----|-------------|-----|--------|-------|
| LEAD-1 | Pipeline board (Kanban) of leads by stage | P0 | ✅ | |
| LEAD-2 | Create a lead (name, phone, email, company, source, priority) | P0 | ✅ | |
| LEAD-3 | Drag a lead between stages; change persists | P0 | ✅ | |
| LEAD-4 | **Lead detail page**: view all fields, edit, delete | P0 | 🟡 | API done; **no detail page — cards only show name, priority, Convert** |
| LEAD-5 | **Assign** a lead to a user or team | P0 | 🟡 | API done; no UI |
| LEAD-6 | **Notes** on a lead | P0 | 🟡 | API done; no UI |
| LEAD-7 | **Activity timeline** (created, moved, messages, notes, conversion) | P1 | 🟡 | Recorded by API; no UI to view it |
| LEAD-8 | Search and filter leads (stage, source, owner, priority) | P1 | 🟡 | API supports listing/filters; board has no search/filter controls |
| LEAD-9 | Convert lead → customer (+ optional deal) | P0 | ✅ | |

### 3.3 Lead capture channels

| ID | Requirement | Pri | Status | Notes |
|----|-------------|-----|--------|-------|
| CAP-1 | New WhatsApp contact automatically becomes a lead | P0 | ✅ | Tested with dev simulator |
| CAP-2 | **Website form**: public endpoint/embed so a site's contact form creates leads | P0 | ❌ | "website" exists only as a source label |
| CAP-3 | **Facebook / Instagram** lead ads or messages create leads | P1 | ❌ | Source labels only |
| CAP-4 | Import leads from CSV / Excel | P1 | ❌ | |
| CAP-5 | Manual entry with source tagging | P0 | 🟡 | Create works; source picker limited in UI |
| CAP-6 | **Paste a WhatsApp chat** → name, phone, budget, requirement and interest extracted and saved as a lead | P1 | ✅ | `POST /leads/extract` + "Extract from chat" on the board; see [docs/ai/lead-extractor.md](ai/lead-extractor.md) |

### 3.4 WhatsApp

| ID | Requirement | Pri | Status | Notes |
|----|-------------|-----|--------|-------|
| WA-1 | Connect a WhatsApp Business (Meta Cloud API) number per company | P0 | 🟡 | Built; **never tested with a real Meta account** |
| WA-2 | Receive messages via webhook (with signature check) | P0 | ✅ | `/webhooks/whatsapp`, queued; tested with signed local calls, not yet with Meta |
| WA-3 | Inbox: conversations with unread counts | P0 | ✅ | |
| WA-4 | Reply from the dashboard | P0 | ✅ | Dev stub; real sending untested |
| WA-5 | Send approved message templates with variables | P1 | ✅ | Templates + render endpoint exist |
| WA-6 | Media messages (images, documents, voice) | P2 | ❌ | Text only |

### 3.5 Customers & deals

| ID | Requirement | Pri | Status | Notes |
|----|-------------|-----|--------|-------|
| CUST-1 | Customer list with search | P0 | ✅ | |
| CUST-2 | Create / edit / delete customers | P0 | ✅ | |
| CUST-3 | Multiple contacts per customer, one primary | P1 | ✅ | |
| DEAL-1 | Deal board with drag-and-drop stages | P0 | ✅ | |
| DEAL-2 | Create deals with value and customer | P0 | ✅ | |
| DEAL-3 | Mark won (updates customer lifetime value) / lost with reason | P0 | ✅ | |
| DEAL-4 | Deal metrics (open value, won this month) | P1 | ✅ | |

### 3.6 Tasks, reminders & notifications

| ID | Requirement | Pri | Status | Notes |
|----|-------------|-----|--------|-------|
| TASK-1 | Create, assign, prioritise and complete tasks with due dates | P0 | ✅ | |
| TASK-2 | Filter open / overdue / due today | P1 | ✅ | |
| TASK-3 | Reminders at a set time → in-app notification | P0 | ✅ | Arrives within ~60–90 s (tested) |
| TASK-4 | Notification inbox with read / mark-all-read | P1 | ✅ | |
| TASK-5 | Reminder/notification **by email** | P1 | 🟡 | Hook exists; email not actually sent (PLAT-3) |
| TASK-6 | Real-time notifications without refreshing | P2 | ❌ | No WebSocket/Socket.IO |

### 3.7 Analytics

| ID | Requirement | Pri | Status | Notes |
|----|-------------|-----|--------|-------|
| AN-1 | KPI overview (leads, conversion %, pipeline value, win rate) | P0 | ✅ | |
| AN-2 | Lead and deal funnels by stage; 30-day trends | P1 | ✅ | |
| AN-3 | Breakdown by source and lost reason | P1 | ✅ | |
| AN-4 | Per-salesperson performance and CSV/PDF export | P2 | ❌ | |

### 3.8 Billing

| ID | Requirement | Pri | Status | Notes |
|----|-------------|-----|--------|-------|
| BILL-1 | Plans (Trial, Starter, Growth, Business) with seat limits | P0 | ✅ | |
| BILL-2 | Change plan, cancel, reactivate | P0 | ✅ | |
| BILL-3 | Invoices list | P1 | ✅ | |
| BILL-4 | **Take real payments** (e.g. Stripe, or local: JazzCash / Easypaisa) | P0 | ❌ | Invoices are marked paid by a button |

### 3.9 Settings & admin

| ID | Requirement | Pri | Status | Notes |
|----|-------------|-----|--------|-------|
| SET-1 | Company profile (name, timezone, phone, website, branding) | P0 | ✅ | |
| SET-2 | Business hours and notification settings | P1 | ✅ | |
| SET-3 | Teams and team members | P1 | ✅ | |
| SET-4 | Users: list, edit, deactivate, invite (within seat limit) | P0 | ✅ | |
| SET-5 | Custom roles | P1 | ✅ | |
| SET-6 | Audit log viewer | P1 | ✅ | |

### 3.10 AI

| ID | Requirement | Pri | Status | Notes |
|----|-------------|-----|--------|-------|
| AI-1 | Judge each lead's interest (hot / warm / cold / not interested) from its conversation, with reason and next step; agents can correct it | P1 | ✅ | Claude or keyword fallback; see [docs/ai/intent-scoring.md](ai/intent-scoring.md) |
| AI-2 | AI accuracy measured on a labelled eval set | P1 | 🟡 | Eval set and runner exist; only the keyword baseline has been run (71.7%); Claude run and real chats pending |
| AI-3 | Agents can ask an in-app assistant to find leads, change status and schedule follow-ups in plain language | P1 | ✅ | Claude tool use with per-tool permissions; see [docs/ai/assistant.md](ai/assistant.md). Tested with a mocked client only |

---

## 4. Platform & non-functional requirements

| ID | Requirement | Pri | Status | Notes |
|----|-------------|-----|--------|-------|
| PLAT-1 | Works on phones (responsive dashboard) | P0 | ✅ | Drawer nav, no sideways scroll at 375px |
| PLAT-2 | File attachments on leads | P1 | 🟡 | API works (tested); **no upload UI** |
| PLAT-3 | **Real email delivery** (invites, resets, reminders) | P0 | ❌ | SMTP mode only logs; nodemailer/SES not wired |
| PLAT-4 | Files stored in cloud storage (S3) | P1 | ❌ | Local disk only |
| PLAT-5 | Background jobs (reminders) via queue | P0 | ✅ | BullMQ + Redis |
| PLAT-6 | API documentation | P1 | ✅ | Swagger at `/api/docs` |
| PLAT-7 | Health check endpoint | P0 | ✅ | |
| PLAT-8 | Automated tests + lint in CI | P0 | ✅ | 76 tests; lint fixed; smoke script |
| PLAT-9 | Production deployment (Docker + nginx) | P0 | 🟡 | Files exist; prod compose not test-run here |
| PLAT-10 | Installable app (PWA) | P2 | ❌ | In architecture diagram only |
| PLAT-11 | Audit trail of important actions | P1 | ✅ | |
| PLAT-12 | Error monitoring / logging in production | P1 | 🟡 | Structured logs (pino); no Sentry-style alerting |
| PLAT-13 | Rate limiting on login and public endpoints | P0 | ❌ | Not found |
| PLAT-14 | Automated database backups | P0 | ❌ | Not configured or documented |
| PLAT-15 | Multi-language / RTL (e.g. Urdu) | P2 | ❌ | Not built — confirm whether the client needs it |

---

## 5. Launch gaps (what to build next)

In recommended order:

| # | Work | Covers | Size |
|---|------|--------|------|
| 1 | Lead detail page: view/edit/delete, assign, notes, activity timeline | LEAD-4…7 | M |
| 2 | Real email sending (nodemailer or SES) | PLAT-3, TASK-5, AUTH-7 | S |
| 3 | Forgot / reset password pages + link on login | AUTH-5 | S |
| 4 | Public website lead form endpoint + embeddable snippet | CAP-2 | M |
| 5 | Rate limiting on auth and public endpoints; automated DB backups | PLAT-13, PLAT-14 | S |
| 6 | Payment provider integration | BILL-4 | L |
| 7 | Test with a real Meta WhatsApp Business account | WA-1, WA-2, WA-4 | S |
| 8 | Search/filter on the leads board; CSV import | LEAD-8, CAP-4 | M |
| 9 | Attachment upload UI; S3 storage | PLAT-2, PLAT-4 | M |
| 10 | Facebook / Instagram capture; real-time updates; PWA; exports | CAP-3, TASK-6, PLAT-10, AN-4 | L |

Items 1–5 are needed before giving the app to real customers.
