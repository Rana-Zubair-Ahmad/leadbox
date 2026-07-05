import type { Address } from "./entities";
import type { UserStatus } from "../enums";

/** Organization profile returned by the API. */
export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  website?: string;
  phone?: string;
  email?: string;
  address?: Address;
  timezone: string;
  locale: string;
  isActive: boolean;
}

/** Organization settings returned by the API. */
export interface OrganizationSettings {
  notifications: {
    emailEnabled: boolean;
    pushEnabled: boolean;
    whatsappEnabled: boolean;
  };
  businessHours: {
    timezone: string;
    days: number[];
    startTime: string;
    endTime: string;
  };
  branding: {
    primaryColor?: string;
    logoUrl?: string;
  };
  features: Record<string, boolean>;
}

/** Team with member count. */
export interface TeamSummary {
  id: string;
  name: string;
  description?: string;
  leaderId?: string;
  memberCount: number;
  createdAt: string;
}

/** Team member detail. */
export interface TeamMemberSummary {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  roleId: string;
  joinedAt: string;
}

/** User list item for team management. */
export interface UserSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roleId: string;
  roleName?: string;
  status: UserStatus;
  teamIds: string[];
  lastLoginAt?: string;
  createdAt: string;
}

/** Invite user request body. */
export interface InviteUserRequest {
  email: string;
  firstName: string;
  lastName: string;
  roleId: string;
}
