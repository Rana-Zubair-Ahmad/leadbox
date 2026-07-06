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

### Webhook (public)

| Method | URL | Description |
|--------|-----|-------------|
| GET | `/whatsapp/webhook` | Meta verification (`hub.verify_token`) |
| POST | `/whatsapp/webhook` | Inbound messages + status updates |

## Environment

```env
WHATSAPP_WEBHOOK_VERIFY_TOKEN=leadbox-dev
WHATSAPP_APP_SECRET=              # optional — validates x-hub-signature-256
WHATSAPP_API_VERSION=v21.0
WHATSAPP_DEV_MODE=true            # stub API calls when access token is dev
```

## Local testing (no Meta account)

1. Set `WHATSAPP_DEV_MODE=true` in `.env`
2. Log in and open **WhatsApp** in the dashboard
3. Connect with access token `dev`, any phone number ID, and your business number
4. Use **Simulate inbound** to create a lead + conversation
5. Select the thread and send a reply

## Meta webhook setup (production)

1. In Meta Developer Console, set callback URL to `https://your-api.com/api/v1/whatsapp/webhook`
2. Use the same verify token as `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
3. Subscribe to `messages` on your WhatsApp Business Account
4. Connect each organization via **Settings** or the WhatsApp page with their phone number ID and token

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

    WA->>API: POST /whatsapp/webhook
    API->>DB: Find org by phone_number_id
    API->>DB: Find lead by phone
    alt New contact
        API->>DB: Create lead (source whatsapp)
        API->>DB: Record lead.created
    end
    API->>DB: Store WhatsAppMessage
    API->>DB: Record message.received
```
