# LeadBox WhatsApp Integration (Milestone 7)

Connect WhatsApp Business API, sync messages, auto-capture leads from inbound chats, and reply from the dashboard.

## Features

- **Connect WhatsApp** — store Meta Cloud API credentials per organization
- **Inbound webhook** — Meta webhook receives messages and delivery status updates
- **Lead capture** — unknown contacts auto-create leads with `source: whatsapp`
- **Conversations** — inbox grouped by lead with unread counts
- **Outbound messages** — send replies via Graph API (dev stub when token is `dev`)
- **Activity tracking** — `message.received` and `message.sent` on lead timelines
- **Dev simulation** — `POST /whatsapp/dev/simulate-inbound` for local testing

## API Endpoints

### Integrations

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/integrations/whatsapp` | `integrations:read` | Connection status |
| POST | `/integrations/whatsapp` | `integrations:write` | Connect / update credentials |
| DELETE | `/integrations/whatsapp` | `integrations:write` | Disconnect |

### Messages

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/whatsapp/conversations` | `leads:read` | List conversation threads |
| GET | `/whatsapp/conversations/:leadId/messages` | `leads:read` | Messages for a lead |
| POST | `/whatsapp/messages` | `leads:write` | Send outbound message |
| POST | `/whatsapp/dev/simulate-inbound` | `integrations:write` | Dev-only inbound simulation |

### Webhook (public, outside the `/api/v1` prefix)

| Method | URL | Description |
|--------|-----|-------------|
| GET | `/webhooks/whatsapp` | Meta verification: returns `hub.challenge` as plain text, or 403 |
| POST | `/webhooks/whatsapp` | Checks `X-Hub-Signature-256`, queues the events, returns 200 |

No login is needed; the signature protects it. Without `WHATSAPP_APP_SECRET` every POST is refused.

## Environment

See `.env.example`. All values are checked at startup (`config/env.validation.ts`) and required in
production. `WHATSAPP_WEBHOOK_VERIFY_TOKEN` still works as the older name of `WHATSAPP_VERIFY_TOKEN`.

The number from the environment belongs to one organization: `WHATSAPP_ORGANIZATION_ID`, or the only
one in the database. Its access token is read from the environment and never stored in MongoDB.
Other organizations can connect their own numbers in the dashboard.

## How it works

| Queue | Job |
|-------|-----|
| `whatsapp-inbound` | Find or create the lead, save the message, schedule the reply |
| `whatsapp-status` | sent / delivered / read / failed updates (a status never moves backwards) |
| `whatsapp-reply` | Read lead details, write the reply, send it |

**Duplicates.** `uniq_external_message` (message id), `uniq_whatsapp_lead` (phone) and
`uniq_reply_per_message` (one reply per customer message) are unique indexes in MongoDB.

**Replies are sent at most once.** The text is saved first, then `sendAttemptedAt` is set right before
calling Meta. A retry sends again only when Meta clearly did not accept the message (rate limit, no
connection). After a timeout or crash the reply is marked failed in the inbox instead of being repeated.

**When the AI stays silent:** non-text messages, a newer message will be answered instead, a team member
already answered, the 24-hour window closed, the customer said goodbye or asked to stop, or
`AI_INTENT_PROVIDER=off`. Without a Claude key a rules baseline asks for missing details only.

**24-hour window.** Free-form text needs a customer message within the last 24 hours. Otherwise send
`{ leadId, templateId, variables }`; the template's name and language must match WhatsApp Manager.

## Local testing (no Meta account)

1. Set `WHATSAPP_DEV_MODE=true` in `.env`
2. Log in and open **WhatsApp** in the dashboard
3. Connect with access token `dev`, any phone number ID, and your business number
4. Use **Simulate inbound** to create a lead + conversation
5. Select the thread and send a reply

## Meta webhook setup (production)

1. In Meta Developer Console, set callback URL to `https://your-api.com/webhooks/whatsapp`
2. Use the same verify token as `WHATSAPP_VERIFY_TOKEN`
3. Subscribe to `messages` on your WhatsApp Business Account
4. Set the `WHATSAPP_*` variables and `WHATSAPP_DEV_MODE=false`, or connect each organization via **Settings** or the WhatsApp page with their phone number ID and token

## Frontend

| Route | Description |
|-------|-------------|
| `/dashboard/messages` | WhatsApp inbox with connect panel and chat UI |

## Lead capture flow

```mermaid
sequenceDiagram
    participant WA as WhatsApp
    participant API as LeadBox API
    participant DB as MongoDB

    WA->>API: POST /webhooks/whatsapp
    API->>DB: Find org by phone_number_id
    API->>DB: Find lead by phone
    alt New contact
        API->>DB: Create lead (source whatsapp)
        API->>DB: Record lead.created
    end
    API->>DB: Store WhatsAppMessage
    API->>DB: Record message.received
```
