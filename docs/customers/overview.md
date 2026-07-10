# LeadBox Customer Management (Milestone 8)

Convert leads to customers, manage customer accounts, and maintain contact records.

## Features

- **Customer CRUD** — list, create, update, delete with tenant scoping and text search
- **Contacts** — add and manage contacts per customer (primary contact support)
- **Lead conversion** — `POST /leads/:id/convert` creates customer + primary contact
- **Optional deal** — auto-creates a deal when lead has pipeline/value
- **Activity tracking** — `lead.converted` recorded on conversion
- **Frontend** — customers page with search, detail panel, and convert-from-leads on Kanban

## API Endpoints

### Customers

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/customers` | `customers:read` | List/search customers |
| POST | `/customers` | `customers:write` | Create customer |
| GET | `/customers/:id` | `customers:read` | Get customer |
| PATCH | `/customers/:id` | `customers:write` | Update customer |
| DELETE | `/customers/:id` | `customers:write` | Soft-delete customer |

### Contacts

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/customers/:id/contacts` | `customers:read` | List contacts |
| POST | `/customers/:id/contacts` | `customers:write` | Add contact |
| PATCH | `/customers/:id/contacts/:contactId` | `customers:write` | Update contact |
| DELETE | `/customers/:id/contacts/:contactId` | `customers:write` | Delete contact |

### Lead conversion

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| POST | `/leads/:id/convert` | `leads:write` + `customers:write` | Convert lead to customer |

**Convert body:**

```json
{
  "createDeal": true,
  "dealTitle": "Acme Corp — Deal"
}
```

## Conversion flow

1. Validates lead is not already converted
2. Creates **Customer** from company name or lead name
3. Creates **primary Contact** from lead person fields
4. Optionally creates **Deal** from lead pipeline/value
5. Marks lead `status: won`, sets `convertedCustomerId` and `convertedAt`
6. Records `lead.converted` activity

## Frontend

| Route | Description |
|-------|-------------|
| `/dashboard/customers` | Customer list, detail, contacts |
| `/dashboard/leads` | "Convert to customer" on lead cards |
