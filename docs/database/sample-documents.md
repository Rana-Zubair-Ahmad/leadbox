# Sample MongoDB Documents

These examples match the Mongoose schemas in Milestone 2. ObjectIds are shown as strings for readability.

## Organization

```json
{
  "_id": "665a1b2c3d4e5f6a7b8c9d01",
  "name": "Demo Company",
  "slug": "demo-company",
  "email": "hello@demo-company.com",
  "timezone": "Asia/Karachi",
  "locale": "en",
  "isActive": true,
  "createdAt": "2026-07-01T10:00:00.000Z",
  "updatedAt": "2026-07-01T10:00:00.000Z"
}
```

## User

```json
{
  "_id": "665a1b2c3d4e5f6a7b8c9d02",
  "organizationId": "665a1b2c3d4e5f6a7b8c9d01",
  "email": "admin@demo-company.com",
  "firstName": "Demo",
  "lastName": "Admin",
  "roleId": "665a1b2c3d4e5f6a7b8c9d03",
  "teamIds": [],
  "status": "active",
  "emailVerifiedAt": "2026-07-01T10:00:00.000Z",
  "deletedAt": null,
  "createdAt": "2026-07-01T10:00:00.000Z",
  "updatedAt": "2026-07-01T10:00:00.000Z"
}
```

## Role

```json
{
  "_id": "665a1b2c3d4e5f6a7b8c9d03",
  "organizationId": "665a1b2c3d4e5f6a7b8c9d01",
  "name": "Admin",
  "slug": "admin",
  "permissionKeys": ["leads:read", "leads:write", "customers:read"],
  "isSystem": true,
  "createdAt": "2026-07-01T10:00:00.000Z",
  "updatedAt": "2026-07-01T10:00:00.000Z"
}
```

## Lead

```json
{
  "_id": "665a1b2c3d4e5f6a7b8c9d10",
  "organizationId": "665a1b2c3d4e5f6a7b8c9d01",
  "firstName": "Ahmed",
  "lastName": "Khan",
  "email": "ahmed@example.com",
  "phone": "+923001234567",
  "company": "Khan Traders",
  "source": "whatsapp",
  "status": "new",
  "priority": "high",
  "pipelineId": "665a1b2c3d4e5f6a7b8c9d04",
  "stageId": "665a1b2c3d4e5f6a7b8c9d05",
  "assignedTo": "665a1b2c3d4e5f6a7b8c9d02",
  "score": 75,
  "value": 50000,
  "currency": "PKR",
  "tags": [{ "name": "hot-lead", "color": "#ef4444" }],
  "customFields": [],
  "attachments": [],
  "deletedAt": null,
  "createdAt": "2026-07-01T11:00:00.000Z",
  "updatedAt": "2026-07-01T11:00:00.000Z"
}
```

## Activity (immutable)

```json
{
  "_id": "665a1b2c3d4e5f6a7b8c9d11",
  "organizationId": "665a1b2c3d4e5f6a7b8c9d01",
  "type": "lead.created",
  "actorId": "665a1b2c3d4e5f6a7b8c9d02",
  "leadId": "665a1b2c3d4e5f6a7b8c9d10",
  "metadata": { "source": "whatsapp" },
  "createdAt": "2026-07-01T11:00:00.000Z"
}
```

## WhatsApp Message

```json
{
  "_id": "665a1b2c3d4e5f6a7b8c9d12",
  "organizationId": "665a1b2c3d4e5f6a7b8c9d01",
  "leadId": "665a1b2c3d4e5f6a7b8c9d10",
  "direction": "inbound",
  "status": "delivered",
  "from": "+923001234567",
  "to": "+923009876543",
  "body": "Hi, I'm interested in your services",
  "externalId": "wamid.HBgL...",
  "deliveredAt": "2026-07-01T11:00:05.000Z",
  "createdAt": "2026-07-01T11:00:05.000Z",
  "updatedAt": "2026-07-01T11:00:05.000Z"
}
```

## Settings (one per organization)

```json
{
  "_id": "665a1b2c3d4e5f6a7b8c9d13",
  "organizationId": "665a1b2c3d4e5f6a7b8c9d01",
  "leadDefaults": {
    "pipelineId": "665a1b2c3d4e5f6a7b8c9d04",
    "stageId": "665a1b2c3d4e5f6a7b8c9d05",
    "assignTo": "665a1b2c3d4e5f6a7b8c9d02",
    "source": "whatsapp"
  },
  "notifications": {
    "emailEnabled": true,
    "pushEnabled": true,
    "whatsappEnabled": true
  },
  "businessHours": {
    "timezone": "Asia/Karachi",
    "days": [1, 2, 3, 4, 5],
    "startTime": "09:00",
    "endTime": "17:00"
  },
  "features": {},
  "createdAt": "2026-07-01T10:00:00.000Z",
  "updatedAt": "2026-07-01T10:00:00.000Z"
}
```
