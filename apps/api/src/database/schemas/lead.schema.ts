import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, LeadIntent, LeadSource, LeadStatus, Priority } from "@leadbox/shared";
import {
  Attachment,
  AttachmentSchema,
  CustomField,
  CustomFieldSchema,
  Tag,
  TagSchema,
} from "./common/embedded.schema";
import { addSoftDelete, addTenantIndexes, excludeSoftDeleted, stringEnum } from "./common/schema.helpers";

export type LeadDocument = HydratedDocument<Lead>;

@Schema({ timestamps: true, collection: COLLECTIONS.LEADS })
export class Lead {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ required: true, trim: true }) firstName!: string;
  @Prop({ trim: true }) lastName?: string;
  @Prop({ lowercase: true, trim: true }) email?: string;
  @Prop({ trim: true }) phone?: string;
  /** Digits-only WhatsApp id, set when a lead is created from an inbound message. */
  @Prop({ trim: true }) whatsappId?: string;
  @Prop({ trim: true }) company?: string;
  @Prop({ trim: true }) title?: string;
  @Prop({ ...stringEnum(LeadSource), default: LeadSource.MANUAL }) source!: LeadSource;
  @Prop({ ...stringEnum(LeadStatus), default: LeadStatus.NEW }) status!: LeadStatus;
  @Prop({ ...stringEnum(Priority), default: Priority.MEDIUM }) priority!: Priority;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Pipeline" }) pipelineId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Stage" }) stageId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User" }) assignedTo?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Team" }) teamId?: string;
  @Prop({ default: 0, min: 0, max: 100 }) score!: number;
  @Prop({ min: 0 }) value?: number;
  @Prop({ default: "USD", uppercase: true }) currency!: string;
  @Prop({ type: [TagSchema], default: [] }) tags!: Tag[];
  @Prop({ type: [CustomFieldSchema], default: [] }) customFields!: CustomField[];
  @Prop({ type: [AttachmentSchema], default: [] }) attachments!: Attachment[];
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Customer" }) convertedCustomerId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Deal" }) convertedDealId?: string;
  @Prop() convertedAt?: Date;
  @Prop() lastContactedAt?: Date;
  @Prop() nextFollowUpAt?: Date;
  @Prop() notes?: string;
  /** Latest interest judgement (AI, rules baseline, or agent correction). scoredAt is stored as an ISO string. */
  @Prop({ type: MongooseSchema.Types.Mixed }) intent?: LeadIntent;
}

export const LeadSchema = SchemaFactory.createForClass(Lead);

addSoftDelete(LeadSchema);
excludeSoftDeleted(LeadSchema);
addTenantIndexes(LeadSchema, [
  { status: 1, createdAt: -1 },
  { assignedTo: 1, status: 1 },
  { pipelineId: 1, stageId: 1 },
  { source: 1 },
  { nextFollowUpAt: 1 },
  { email: 1 },
  { phone: 1 },
  { "intent.label": 1, "intent.score": -1 },
]);
/** Two messages arriving at once from a new number must not create two leads. */
LeadSchema.index(
  { organizationId: 1, whatsappId: 1 },
  {
    name: "uniq_whatsapp_lead",
    unique: true,
    partialFilterExpression: { whatsappId: { $type: "string" }, deletedAt: null },
  },
);
LeadSchema.index(
  { organizationId: 1, firstName: "text", lastName: "text", email: "text", phone: "text", company: "text" },
  { name: "lead_text_search" },
);
