# LeadBox Analytics & Reporting (Milestone 11)

Pipeline dashboards, conversion metrics, source breakdown, and activity trends.

## Features

- **Overview KPIs** — leads, conversion rate, open deals, win rate, pipeline value, customers
- **Funnel** — stage distribution for leads or deals on a pipeline
- **Conversion** — lead→customer, lead→deal, deal win rate, average cycle times
- **By source** — lead volume and conversion rate per acquisition channel
- **Lost reasons** — top reasons for lost deals
- **Trends** — daily created / converted / won / lost for the last 7–90 days

## API Endpoints

All endpoints require `reports:read`.

| Method | URL | Description |
|--------|-----|-------------|
| GET | `/analytics/overview` | KPI strip |
| GET | `/analytics/funnel?entity=leads\|deals&pipelineId=` | Stage funnel |
| GET | `/analytics/conversion` | Conversion & win rates |
| GET | `/analytics/by-source` | Lead source breakdown |
| GET | `/analytics/lost-reasons` | Top lost reasons |
| GET | `/analytics/trends?days=30` | Daily trend series |

## Permissions

Uses existing catalog permission:

- `reports:read` — Admin, Manager, Member

## Frontend

| Route | Description |
|-------|-------------|
| `/dashboard/analytics` | Full analytics dashboard |

## Demo seed

When `SEED_DATABASE=true`, the demo org is backfilled with multi-stage leads, conversions, won/lost deals, and source diversity so the analytics page has visible data.
