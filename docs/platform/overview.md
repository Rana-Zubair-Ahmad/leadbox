# LeadBox Templates, Attachments, Audit & Jobs (M13–M16)

## M13 — Message Templates

CRUD for WhatsApp / email / SMS templates with `{{variable}}` interpolation.

| Method | URL | Permission |
|--------|-----|------------|
| GET/POST | `/templates` | `templates:read` / `templates:write` |
| GET/PATCH/DELETE | `/templates/:id` | same |
| POST | `/templates/:id/render` | `templates:read` |

UI: Settings → Templates

## M14 — File Attachments

Local disk uploads for lead files (S3-ready key layout `orgId/leadId/uuid.ext`).

| Method | URL | Permission |
|--------|-----|------------|
| GET | `/leads/:leadId/attachments` | `leads:read` |
| POST | `/leads/:leadId/attachments` | `leads:write` (multipart `file`) |
| GET | `/leads/:leadId/attachments/download?key=` | `leads:read` |
| DELETE | `/leads/:leadId/attachments?key=` | `leads:write` |

Set `UPLOAD_DIR` (default `./uploads`).

## M15 — Audit Logging

Append-only audit trail via global interceptor on mutating API calls.

| Method | URL | Permission |
|--------|-----|------------|
| GET | `/audit-logs` | `audit:read` |

UI: Settings → Audit

## M16 — Background Jobs

BullMQ worker on Redis processes due reminders every 60 seconds (`JobsModule`).

Email provider switch: `EMAIL_PROVIDER=console|smtp` with optional `SMTP_*` env vars.
