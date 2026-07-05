# LeadBox Organizations & Teams (Milestone 5)

Organization management, team CRUD, user invitations, and settings UI.

## API Endpoints

### Organizations

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/organizations/me` | `settings:read` | Get org profile |
| PATCH | `/organizations/me` | `settings:write` | Update org profile |
| GET | `/organizations/me/settings` | `settings:read` | Get org settings |
| PATCH | `/organizations/me/settings` | `settings:write` | Update notifications, hours, branding |

### Teams

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/teams` | `teams:read` | List teams |
| POST | `/teams` | `teams:write` | Create team |
| GET | `/teams/:id` | `teams:read` | Get team |
| PATCH | `/teams/:id` | `teams:write` | Update team |
| DELETE | `/teams/:id` | `teams:write` | Soft-delete team |
| GET | `/teams/:id/members` | `teams:read` | List members |
| POST | `/teams/:id/members` | `teams:write` | Add member |
| DELETE | `/teams/:id/members/:userId` | `teams:write` | Remove member |

### Users

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/users` | `users:read` | List users |
| GET | `/users/:id` | `users:read` | Get user |
| PATCH | `/users/:id` | `users:write` | Update user |
| DELETE | `/users/:id` | `users:write` | Deactivate user |
| POST | `/users/invite` | `users:write` | Invite user (checks seat limit) |

### Invitations

| Method | URL | Auth | Description |
|--------|-----|------|-------------|
| POST | `/auth/accept-invite` | None | Set password and activate invited user |

## Invitation flow

```mermaid
sequenceDiagram
    participant Admin
    participant API
    participant Redis
    participant Invitee

    Admin->>API: POST /users/invite
    API->>API: Create user (status: invited)
    API->>Redis: Store invite token (7 days)
    API-->>Admin: Invitation sent (dev: logged to console)

    Invitee->>API: POST /auth/accept-invite
    API->>Redis: Validate token
    API->>API: Set password, status: active
    Invitee->>API: POST /auth/login
```

## Seat limits

Invites check `Subscription.seats` against active + invited users. Default trial plan includes 5 seats.

## Team membership

Adding a member creates a `TeamMember` record and adds the team ID to `User.teamIds`. Both stay in sync on add/remove.

## Frontend

| Route | Description |
|-------|-------------|
| `/dashboard/settings` | Tabbed hub: Organization, Teams, Users, Roles |
| `/accept-invite?token=...` | Accept invitation and set password |
