# LeadBox RBAC & Multi-Tenancy (Milestone 4)

Role-based access control and tenant isolation enforced at the API layer.

## Architecture

```mermaid
flowchart LR
    JWT[JWT Access Token] --> Strategy[JwtStrategy]
    Strategy --> Enrich[PermissionsService.enrichRequestUser]
    Enrich --> RequestUser[RequestUser + permissions]
    RequestUser --> Guards[JwtAuthGuard + TenantGuard + PermissionsGuard]
    RequestUser --> Interceptor[TenantContextInterceptor]
    Interceptor --> ALS[AsyncLocalStorage TenantContext]
    ALS --> Services[Feature Services]
    Services --> Repo[TenantScopedRepository]
```

## Default roles

Every new organization receives three system roles:

| Role | Slug | Access |
|------|------|--------|
| Admin | `admin` | All 21 permissions |
| Manager | `manager` | Leads, customers, deals, teams, reports (no billing/roles write) |
| Member | `member` | Read/update assigned leads, read customers/deals |

Custom roles can be created by users with `roles:write`.

## Permission catalog

21 global permissions in `SYSTEM_PERMISSIONS` (`packages/shared/src/permissions.ts`):

```
leads:read, leads:write, leads:delete, leads:assign
customers:read, customers:write
deals:read, deals:write
teams:read, teams:write
settings:read, settings:write
billing:read, billing:write
integrations:read, integrations:write
reports:read
users:read, users:write
roles:read, roles:write
```

## API endpoints

| Method | URL | Permission | Description |
|--------|-----|------------|-------------|
| GET | `/permissions` | `roles:read` | List global permission catalog |
| GET | `/roles` | `roles:read` | List org roles |
| GET | `/roles/:id` | `roles:read` | Get role by ID |
| POST | `/roles` | `roles:write` | Create custom role |
| PATCH | `/roles/:id` | `roles:write` | Update custom role |
| DELETE | `/roles/:id` | `roles:write` | Delete custom role |

## Guards & decorators

```typescript
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@RequirePermissions("leads:read")
@Get()
listLeads() { ... }

@RequireAnyPermission("billing:read", "billing:write")
@Get("billing")
getBilling() { ... }
```

## Tenant isolation

Use `TenantScopedRepository` for all tenant-scoped queries:

```typescript
const repo = new TenantScopedRepository(this.leadModel, user.organizationId);
return repo.find({ status: "open" }); // always includes organizationId
```

`TenantContextInterceptor` sets AsyncLocalStorage context from the authenticated user so services can read `TenantContextService.getOrganizationId()` without threading IDs through every method.

## Frontend

- `usePermissions()` hook — `can("roles:read")` checks
- `<CanAccess permission="roles:read">` — conditional UI rendering
- Settings page shows roles list for authorized users

## Auth response changes

`/auth/me`, login, and register now include:

```json
{
  "roleSlug": "admin",
  "roleName": "Admin",
  "permissions": ["leads:read", "leads:write", "..."]
}
```
