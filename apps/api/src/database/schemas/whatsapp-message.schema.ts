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
  @Prop() mediaUrl?: string;
  @Prop() mediaMimeType?: string;
  @Prop({ sparse: true }) externalId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Template" }) templateId?: string;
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
WhatsAppMessageSchema.index({ organizationId: 1, externalId: 1 }, { unique: true, sparse: true });
