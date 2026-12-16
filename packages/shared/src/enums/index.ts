/** Lead lifecycle status within a pipeline stage. */
export enum LeadStatus {
  NEW = "new",
  CONTACTED = "contacted",
  QUALIFIED = "qualified",
  PROPOSAL = "proposal",
  NEGOTIATION = "negotiation",
  WON = "won",
  LOST = "lost",
}

/** Channel where a lead originated. */
export enum LeadSource {
  WHATSAPP = "whatsapp",
  FACEBOOK = "facebook",
  INSTAGRAM = "instagram",
  WEBSITE = "website",
  PHONE = "phone",
  MANUAL = "manual",
  REFERRAL = "referral",
  OTHER = "other",
}

/** Priority levels used on leads, tasks, and reminders. */
export enum Priority {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  URGENT = "urgent",
}

/** Deal outcome status. */
export enum DealStatus {
  OPEN = "open",
  WON = "won",
  LOST = "lost",
}

/** Task completion status. */
export enum TaskStatus {
  PENDING = "pending",
  IN_PROGRESS = "in_progress",
  COMPLETED = "completed",
  CANCELLED = "cancelled",
}

/** Reminder delivery status. */
export enum ReminderStatus {
  SCHEDULED = "scheduled",
  SENT = "sent",
  COMPLETED = "completed",
  CANCELLED = "cancelled",
}

/** Types of timeline activities. */
export enum ActivityType {
  LEAD_CREATED = "lead.created",
  LEAD_UPDATED = "lead.updated",
  LEAD_ASSIGNED = "lead.assigned",
  LEAD_STATUS_CHANGED = "lead.status_changed",
  LEAD_CONVERTED = "lead.converted",
  NOTE_ADDED = "note.added",
  TASK_CREATED = "task.created",
  TASK_COMPLETED = "task.completed",
  MESSAGE_RECEIVED = "message.received",
  MESSAGE_SENT = "message.sent",
  DEAL_CREATED = "deal.created",
  DEAL_WON = "deal.won",
  DEAL_LOST = "deal.lost",
  LEAD_INTENT_SCORED = "lead.intent_scored",
  LEAD_INTENT_CORRECTED = "lead.intent_corrected",
  LEAD_CHAT_EXTRACTED = "lead.chat_extracted",
}

/** WhatsApp message direction. */
export enum MessageDirection {
  INBOUND = "inbound",
  OUTBOUND = "outbound",
}

/** WhatsApp message delivery status. */
export enum MessageStatus {
  PENDING = "pending",
  SENT = "sent",
  DELIVERED = "delivered",
  READ = "read",
  FAILED = "failed",
}

/** In-app / email / push notification types. */
export enum NotificationType {
  LEAD_ASSIGNED = "lead.assigned",
  TASK_DUE = "task.due",
  REMINDER = "reminder",
  MENTION = "mention",
  SYSTEM = "system",
}

/** Supported third-party integrations. */
export enum IntegrationProvider {
  WHATSAPP = "whatsapp",
  FACEBOOK = "facebook",
  INSTAGRAM = "instagram",
  GOOGLE_ANALYTICS = "google_analytics",
  STRIPE = "stripe",
  WEBHOOK = "webhook",
}

/** Subscription billing status. */
export enum SubscriptionStatus {
  TRIALING = "trialing",
  ACTIVE = "active",
  PAST_DUE = "past_due",
  CANCELLED = "cancelled",
  EXPIRED = "expired",
}

/** Invoice payment status. */
export enum BillingStatus {
  DRAFT = "draft",
  OPEN = "open",
  PAID = "paid",
  VOID = "void",
  UNCOLLECTIBLE = "uncollectible",
}

/** Organization membership status. */
export enum UserStatus {
  INVITED = "invited",
  ACTIVE = "active",
  SUSPENDED = "suspended",
  DEACTIVATED = "deactivated",
}

/** Template channel type. */
export enum TemplateType {
  WHATSAPP = "whatsapp",
  EMAIL = "email",
  SMS = "sms",
}

/** Audit log action verbs. */
export enum AuditAction {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LOGIN = "login",
  LOGOUT = "logout",
  EXPORT = "export",
  IMPORT = "import",
}

/** How interested a lead is, judged from their conversation (AI intent scoring). */
export enum IntentLabel {
  HOT = "hot",
  WARM = "warm",
  COLD = "cold",
  NOT_INTERESTED = "not_interested",
}

/** Who set a lead's intent label. */
export enum IntentSource {
  /** Large language model (Claude). */
  AI = "ai",
  /** Keyword rules baseline — used when no AI credentials are configured. */
  RULES = "rules",
  /** A human agent corrected the label. */
  AGENT = "agent",
}
