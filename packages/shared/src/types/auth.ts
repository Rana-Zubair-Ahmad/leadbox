import type { UserStatus } from "../enums";
import type { PermissionKey } from "../permissions";

/** Authenticated user returned by login, register, and /auth/me. */
export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  permissions: PermissionKey[];
  status: UserStatus;
  emailVerified: boolean;
}

/** Short-lived JWT access token returned in JSON responses. */
export interface AuthTokens {
  accessToken: string;
  expiresIn: number;
}

/** Standard auth response shape for register and login. */
export interface AuthResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

/** JWT payload embedded in access tokens. */
export interface JwtPayload {
  sub: string;
  email: string;
  organizationId: string;
  roleId: string;
}
