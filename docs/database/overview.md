# LeadBox Database Design

Milestone 2 defines the complete MongoDB schema for LeadBox — a multi-tenant WhatsApp-first CRM.

## Design Principles

### 1. Shared database + tenant ID

Every tenant-scoped document carries `organizationId`. Queries **must** filter by it:

```javascript
db.leads.find({ organizationId: ObjectId("..."), status: "new" })
```

**Why:** Cost-effective at 100k+ tenants. Enforced in M4 via guards and repository patterns.

### 2. Compound indexes lead with `organizationId`

All indexes start with `organizationId` so MongoDB can efficiently scope queries to one tenant:

```
{ organizationId: 1, status: 1, createdAt: -1 }
{ organizationId: 1, email: 1 }  // unique
```

### 3. Soft delete vs immutable

| Pattern | Collections | Reason |
|---------|-------------|--------|
| Soft delete (`deletedAt`) | Users, Leads, Customers, Teams, Deals, Tasks | Recoverable deletes, audit trail |
| Immutable (no updates) | Activities, AuditLogs | Timeline integrity |
| Hard delete only | Notifications | Ephemeral, low value |

### 4. References over embedding

Related entities use ObjectId references (not embedding) for:
- Independent querying and indexing
- Avoiding document size limits (16 MB)
- Clean updates without cascading writes

Small arrays (tags, custom fields, attachments) are embedded.

---

## Entity Relationship Diagram

```mermaid
erDiagram
    Organization ||--o{ User : has
    Organization ||--o{ Team : has
    Organization ||--o{ Role : defines
    Organization ||--o{ Pipeline : owns
    Organization ||--o{ Lead : owns
    Organization ||--o{ Customer : owns
    Organization ||--o{ Settings : configures
    Organization ||--o{ Subscription : has
    Organization ||--o{ Integration : connects
    Organization ||--o{ AuditLog : generates

    Permission ||--o{ Role : "grants via permissionKeys"

    Role ||--o{ User : assigned

    Team ||--o{ TeamMember : has
    User ||--o{ TeamMember : belongs

    Pipeline ||--o{ Stage : contains
    Stage ||--o{ Lead : contains
    Pipeline ||--o{ Deal : tracks

    Lead ||--o{ Activity : tracks
    Lead ||--o{ Note : has
    Lead ||--o{ Task : has
    Lead ||--o{ Reminder : schedules
    Lead ||--o{ WhatsAppMessage : exchanges
    Lead ||--o| Customer : converts_to
    Lead ||--o| Deal : converts_to

    Customer ||--o{ Contact : has
    Customer ||--o{ Deal : has
    Customer ||--o{ Note : has

    Deal ||--o{ Activity : tracks
    Deal ||--o{ Task : has

    User ||--o{ Notification : receives
    User ||--o{ Task : assigned
    User ||--o{ AuditLog : performs

    Template ||--o{ WhatsAppMessage : uses

    Subscription ||--o{ Billing : invoices
```

---

## Collections (24 total)

| Collection | Tenant-scoped | Soft delete | Description |
|------------|---------------|-------------|-------------|
| `organizations` | No (root) | No | Tenant root entity |
| `permissions` | No (global) | No | Permission catalog |
| `users` | Yes | Yes | Organization members |
| `roles` | Yes | No | RBAC roles per org |
| `teams` | Yes | Yes | Team groupings |
| `team_members` | Yes | No | User ↔ Team join |
| `pipelines` | Yes | Yes | Sales pipelines |
| `stages` | Yes | Yes | Pipeline stages |
| `leads` | Yes | Yes | Primary CRM entity |
| `customers` | Yes | Yes | Converted accounts |
| `contacts` | Yes | Yes | People linked to leads/customers |
| `deals` | Yes | Yes | Revenue opportunities |
| `notes` | Yes | No | Text notes on entities |
| `activities` | Yes | No (immutable) | Timeline events |
| `tasks` | Yes | Yes | Action items |
| `reminders` | Yes | No | Scheduled follow-ups |
| `whatsapp_messages` | Yes | No | Message history |
| `templates` | Yes | Yes | WhatsApp/email templates |
| `notifications` | Yes | No | In-app notifications |
| `audit_logs` | Yes | No (immutable) | Security audit trail |
| `integrations` | Yes | No | Third-party configs |
| `subscriptions` | Yes | No | Billing plans |
| `billing` | Yes | No | Invoices |
| `settings` | Yes | No | Org preferences (1 per org) |

---

## Key Indexes

### Leads (highest query volume)

```
{ organizationId: 1 }
{ organizationId: 1, email: 1 }
{ organizationId: 1, status: 1, createdAt: -1 }
{ organizationId: 1, assignedTo: 1, status: 1 }
{ organizationId: 1, pipelineId: 1, stageId: 1 }
{ organizationId: 1, nextFollowUpAt: 1 }
{ organizationId: 1, firstName: "text", lastName: "text", email: "text", phone: "text", company: "text" }
```

### Users

```
{ organizationId: 1, email: 1 }  unique
{ organizationId: 1, status: 1 }
```

### WhatsApp Messages

```
{ organizationId: 1, externalId: 1 }  unique, sparse
{ organizationId: 1, leadId: 1, createdAt: -1 }
```

See individual schema files in `apps/api/src/database/schemas/` for full index definitions.

---

## Sample Documents

See [sample-documents.md](./sample-documents.md) for JSON examples.

---

## Seeding Development Data

Set `SEED_DATABASE=true` in `.env` and restart the API. This creates:

- Global permission catalog (21 permissions)
- Demo organization (`demo-company`)
- Admin user (`admin@demo-company.com`)
- Default sales pipeline with 6 stages
- Sample lead (Ahmed Khan via WhatsApp)
- Trial subscription

---

## File Locations

| What | Where |
|------|-------|
| Mongoose schemas | `apps/api/src/database/schemas/` |
| Shared TypeScript types | `packages/shared/src/types/entities.ts` |
| Enums | `packages/shared/src/enums/` |
| Collection names | `packages/shared/src/index.ts` → `COLLECTIONS` |
| Seed service | `apps/api/src/database/seed/seed.service.ts` |
| Schema tests | `apps/api/test/schemas/` |

---

## Next: Milestone 5

Organizations & Teams — team management, user invitations, and organization settings built on the RBAC layer defined in M4.
