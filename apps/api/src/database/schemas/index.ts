export * from "./organization.schema";
export * from "./user.schema";
export * from "./permission.schema";
export * from "./role.schema";
export * from "./team.schema";
export * from "./team-member.schema";
export * from "./pipeline.schema";
export * from "./stage.schema";
export * from "./lead.schema";
export * from "./customer.schema";
export * from "./contact.schema";
export * from "./deal.schema";
export * from "./note.schema";
export * from "./activity.schema";
export * from "./task.schema";
export * from "./reminder.schema";
export * from "./whatsapp-message.schema";
export * from "./template.schema";
export * from "./notification.schema";
export * from "./audit-log.schema";
export * from "./integration.schema";
export * from "./subscription.schema";
export * from "./billing.schema";
export * from "./settings.schema";
export * from "./lead-extraction.schema";

import { Organization, OrganizationSchema } from "./organization.schema";
import { User, UserSchema } from "./user.schema";
import { Permission, PermissionSchema } from "./permission.schema";
import { Role, RoleSchema } from "./role.schema";
import { Team, TeamSchema } from "./team.schema";
import { TeamMember, TeamMemberSchema } from "./team-member.schema";
import { Pipeline, PipelineSchema } from "./pipeline.schema";
import { Stage, StageSchema } from "./stage.schema";
import { Lead, LeadSchema } from "./lead.schema";
import { Customer, CustomerSchema } from "./customer.schema";
import { Contact, ContactSchema } from "./contact.schema";
import { Deal, DealSchema } from "./deal.schema";
import { Note, NoteSchema } from "./note.schema";
import { Activity, ActivitySchema } from "./activity.schema";
import { Task, TaskSchema } from "./task.schema";
import { Reminder, ReminderSchema } from "./reminder.schema";
import { WhatsAppMessage, WhatsAppMessageSchema } from "./whatsapp-message.schema";
import { Template, TemplateSchema } from "./template.schema";
import { Notification, NotificationSchema } from "./notification.schema";
import { AuditLog, AuditLogSchema } from "./audit-log.schema";
import { Integration, IntegrationSchema } from "./integration.schema";
import { Subscription, SubscriptionSchema } from "./subscription.schema";
import { Billing, BillingSchema } from "./billing.schema";
import { Settings, SettingsSchema } from "./settings.schema";
import { LeadExtraction, LeadExtractionSchema } from "./lead-extraction.schema";

/** All Mongoose model registrations — import this array in SchemasModule. */
export const SCHEMA_REGISTRATIONS = [
  { name: Organization.name, schema: OrganizationSchema },
  { name: User.name, schema: UserSchema },
  { name: Permission.name, schema: PermissionSchema },
  { name: Role.name, schema: RoleSchema },
  { name: Team.name, schema: TeamSchema },
  { name: TeamMember.name, schema: TeamMemberSchema },
  { name: Pipeline.name, schema: PipelineSchema },
  { name: Stage.name, schema: StageSchema },
  { name: Lead.name, schema: LeadSchema },
  { name: Customer.name, schema: CustomerSchema },
  { name: Contact.name, schema: ContactSchema },
  { name: Deal.name, schema: DealSchema },
  { name: Note.name, schema: NoteSchema },
  { name: Activity.name, schema: ActivitySchema },
  { name: Task.name, schema: TaskSchema },
  { name: Reminder.name, schema: ReminderSchema },
  { name: WhatsAppMessage.name, schema: WhatsAppMessageSchema },
  { name: Template.name, schema: TemplateSchema },
  { name: Notification.name, schema: NotificationSchema },
  { name: AuditLog.name, schema: AuditLogSchema },
  { name: Integration.name, schema: IntegrationSchema },
  { name: Subscription.name, schema: SubscriptionSchema },
  { name: Billing.name, schema: BillingSchema },
  { name: Settings.name, schema: SettingsSchema },
  { name: LeadExtraction.name, schema: LeadExtractionSchema },
] as const;
