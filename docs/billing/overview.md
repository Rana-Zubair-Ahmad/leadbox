# LeadBox Billing & Subscriptions (Milestone 12)

Plan catalog, seat limits, trial lifecycle, and invoices.

## Features

- Built-in plans: Trial, Starter, Growth, Business
- Subscription status with seat usage
- Change plan / update seats / cancel / reactivate
- Invoice list + mark paid (manual / dev payment)
- Trial expiry detection on subscription read

## API

All endpoints require `billing:read` or `billing:write`.

| Method | URL | Description |
|--------|-----|-------------|
| GET | `/billing/plans` | Plan catalog |
| GET | `/billing/subscription` | Current subscription |
| PATCH | `/billing/subscription/plan` | Change plan |
| PATCH | `/billing/subscription/seats` | Update seats |
| POST | `/billing/subscription/cancel` | Cancel |
| POST | `/billing/subscription/reactivate` | Reactivate |
| GET | `/billing/invoices` | List invoices |
| POST | `/billing/invoices/:id/pay` | Mark paid |

## Frontend

`/dashboard/billing`
