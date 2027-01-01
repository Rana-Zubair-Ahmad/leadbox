import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, MessageDirection, MessageStatus } from "@leadbox/shared";
import { addTenantIndexes, stringEnum } from "./common/schema.helpers";

export type WhatsAppMessageDocument = HydratedDocument<WhatsAppMessage>;

@Schema({ timestamps: true, collection: COLLECTIONS.WHATSAPP_MESSAGES })
export class WhatsAppMessage {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Lead" }) leadId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Customer" }) customerId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Contact" }) contactId?: string;
  @Prop({ ...stringEnum(MessageDirection), required: true }) direction!: MessageDirection;
  @Prop({ ...stringEnum(MessageStatus), default: MessageStatus.PENDING }) status!: MessageStatus;
  @Prop({ required: true }) from!: string;
  @Prop({ required: true }) to!: string;
  @Prop({ required: true }) body!: string;
  /** Meta message type: text, image, audio, location, template… */
  @Prop({ default: "text" }) type!: string;
  @Prop() mediaUrl?: string;
  @Prop() mediaMimeType?: string;
  @Prop({ sparse: true }) externalId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Template" }) templateId?: string;
  /** AI replies only: externalId of the customer message this answers. Unique, so each message gets one reply. */
  @Prop() inReplyTo?: string;
  /** AI replies only: set just before calling Meta. Once set, the message is never sent a second time. */
  @Prop() sendAttemptedAt?: Date;
  /** Meta's error code and message when sending failed. */
  @Prop() errorCode?: number;
  @Prop() errorMessage?: string;
  @Prop() sentAt?: Date;
  @Prop() deliveredAt?: Date;
  @Prop() readAt?: Date;
}

export const WhatsAppMessageSchema = SchemaFactory.createForClass(WhatsAppMessage);

addTenantIndexes(WhatsAppMessageSchema, [
  { leadId: 1, createdAt: -1 },
  { externalId: 1 },
  { direction: 1, createdAt: -1 },
]);
/**
 * Deduplication. The key order differs from the plain tenant index above on purpose:
 * MongoDB refuses two indexes with the same keys but different options, which is how an
 * earlier unique index here silently never got created. Partial, so messages without an
 * id (failed sends) do not clash with each other.
 */
WhatsAppMessageSchema.index(
  { externalId: 1, organizationId: 1 },
  {
    name: "uniq_external_message",
    unique: true,
    partialFilterExpression: { externalId: { $type: "string" } },
  },
);
/** One automatic reply per customer message, even if a job runs twice. */
WhatsAppMessageSchema.index(
  { inReplyTo: 1, organizationId: 1 },
  {
    name: "uniq_reply_per_message",
    unique: true,
    partialFilterExpression: { inReplyTo: { $type: "string" } },
  },
);
