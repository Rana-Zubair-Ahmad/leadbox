/** MongoDB document base fields present on all collections. */
export interface BaseDocument {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Fields shared by every tenant-scoped document. */
export interface TenantDocument extends BaseDocument {
  organizationId: string;
}

/** Soft-deletable tenant document — deletedAt null means active. */
export interface SoftDeleteDocument extends TenantDocument {
  deletedAt: Date | null;
}

/** Embedded address used on organizations, customers, and leads. */
export interface Address {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

/** User-defined field on leads and customers. */
export interface CustomField {
  key: string;
  label: string;
  value: string | number | boolean | null;
  type: "text" | "number" | "boolean" | "date" | "select";
}

/** Tag applied to leads and customers. */
export interface Tag {
  name: string;
  color?: string;
}

/** File attachment metadata — actual files stored in S3 (M14). */
export interface Attachment {
  key: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: Date;
}

/** Organization — root tenant entity. */
export interface Organization extends BaseDocument {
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

/** Application user belonging to an organization. */
export interface User extends SoftDeleteDocument {
  email: string;
  passwordHash?: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  phone?: string;
  roleId: string;
  teamIds: string[];
  status: import("../enums").UserStatus;
  lastLoginAt?: Date;
  emailVerifiedAt?: Date;
}

/** Global permission catalog entry — not tenant-scoped. */
export interface Permission extends BaseDocument {
  key: string;
  resource: string;
  action: string;
  description: string;
}

/** Organization-scoped role with assigned permissions. */
export interface Role extends TenantDocument {
  name: string;
  slug: string;
  description?: string;
  permissionKeys: string[];
  isSystem: boolean;
}

/** Team within an organization. */
export interface Team extends SoftDeleteDocument {
  name: string;
  description?: string;
  leaderId?: string;
}

/** Team membership join table. */
export interface TeamMember extends TenantDocument {
  teamId: string;
  userId: string;
}

/** Sales pipeline definition. */
export interface Pipeline extends SoftDeleteDocument {
  name: string;
  description?: string;
  isDefault: boolean;
  order: number;
}

/** Stage within a pipeline. */
export interface Stage extends SoftDeleteDocument {
  pipelineId: string;
  name: string;
  order: number;
  probability: number;
  color?: string;
}

/** CRM lead — primary sales entity. */
export interface Lead extends SoftDeleteDocument {
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  company?: string;
  title?: string;
  source: import("../enums").LeadSource;
  status: import("../enums").LeadStatus;
  priority: import("../enums").Priority;
  pipelineId?: string;
  stageId?: string;
  assignedTo?: string;
  teamId?: string;
  score: number;
  value?: number;
  currency: string;
  tags: Tag[];
  customFields: CustomField[];
  attachments: Attachment[];
  convertedCustomerId?: string;
  convertedDealId?: string;
  convertedAt?: Date;
  lastContactedAt?: Date;
  nextFollowUpAt?: Date;
  notes?: string;
}

/** Converted customer account. */
export interface Customer extends SoftDeleteDocument {
  name: string;
  email?: string;
  phone?: string;
  website?: string;
  industry?: string;
  address?: Address;
  assignedTo?: string;
  tags: Tag[];
  customFields: CustomField[];
  leadId?: string;
  lifetimeValue: number;
  currency: string;
}

/** Contact person linked to a customer or lead. */
export interface Contact extends SoftDeleteDocument {
  customerId?: string;
  leadId?: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  title?: string;
  isPrimary: boolean;
}

/** Sales deal linked to a customer. */
export interface Deal extends SoftDeleteDocument {
  customerId: string;
  leadId?: string;
  pipelineId: string;
  stageId: string;
  title: string;
  value: number;
  currency: string;
  status: import("../enums").DealStatus;
  probability: number;
  assignedTo?: string;
  expectedCloseDate?: Date;
  closedAt?: Date;
  lostReason?: string;
}

/** Note attached to a lead, customer, or deal. */
export interface Note extends TenantDocument {
  leadId?: string;
  customerId?: string;
  dealId?: string;
  authorId: string;
  content: string;
  isPinned: boolean;
}

/** Immutable timeline event. */
export interface Activity extends TenantDocument {
  type: import("../enums").ActivityType;
  actorId?: string;
  leadId?: string;
  customerId?: string;
  dealId?: string;
  metadata: Record<string, unknown>;
}

/** Action item for a user or team. */
export interface Task extends SoftDeleteDocument {
  title: string;
  description?: string;
  leadId?: string;
  customerId?: string;
  dealId?: string;
  assignedTo: string;
  createdBy: string;
  status: import("../enums").TaskStatus;
  priority: import("../enums").Priority;
  dueAt?: Date;
  completedAt?: Date;
}

/** Scheduled follow-up reminder. */
export interface Reminder extends TenantDocument {
  leadId?: string;
  customerId?: string;
  dealId?: string;
  taskId?: string;
  userId: string;
  title: string;
  message?: string;
  remindAt: Date;
  status: import("../enums").ReminderStatus;
  sentAt?: Date;
}

/** WhatsApp message record. */
export interface WhatsAppMessage extends TenantDocument {
  leadId?: string;
  customerId?: string;
  contactId?: string;
  direction: import("../enums").MessageDirection;
  status: import("../enums").MessageStatus;
  from: string;
  to: string;
  body: string;
  mediaUrl?: string;
  mediaMimeType?: string;
  externalId?: string;
  templateId?: string;
  sentAt?: Date;
  deliveredAt?: Date;
  readAt?: Date;
}

/** Message template for WhatsApp or email. */
export interface Template extends SoftDeleteDocument {
  name: string;
  type: import("../enums").TemplateType;
  subject?: string;
  body: string;
  variables: string[];
  externalId?: string;
  isApproved: boolean;
  language: string;
}

/** User notification. */
export interface Notification extends TenantDocument {
  userId: string;
  type: import("../enums").NotificationType;
  title: string;
  body: string;
  link?: string;
  isRead: boolean;
  readAt?: Date;
}

/** Immutable audit log entry. */
export interface AuditLog extends TenantDocument {
  userId?: string;
  action: import("../enums").AuditAction;
  resource: string;
  resourceId?: string;
  changes?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

/** Third-party integration configuration. */
export interface Integration extends TenantDocument {
  provider: import("../enums").IntegrationProvider;
  name: string;
  isActive: boolean;
  credentials: Record<string, string>;
  settings: Record<string, unknown>;
  lastSyncAt?: Date;
}

/** Organization subscription plan. */
export interface Subscription extends TenantDocument {
  planId: string;
  planName: string;
  status: import("../enums").SubscriptionStatus;
  seats: number;
  trialEndsAt?: Date;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelledAt?: Date;
  externalId?: string;
}

/** Billing invoice record. */
export interface Billing extends TenantDocument {
  subscriptionId?: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  status: import("../enums").BillingStatus;
  dueDate?: Date;
  paidAt?: Date;
  externalId?: string;
  lineItems: Array<{ description: string; amount: number; quantity: number }>;
}

/** Organization-level settings document (one per org). */
export interface Settings extends TenantDocument {
  leadDefaults: {
    pipelineId?: string;
    stageId?: string;
    assignTo?: string;
    source?: import("../enums").LeadSource;
  };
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
