import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { BillingStatus, COLLECTIONS } from "@leadbox/shared";
import { BillingLineItem, BillingLineItemSchema } from "./common/embedded.schema";
import { addTenantIndexes, stringEnum } from "./common/schema.helpers";

export type BillingDocument = HydratedDocument<Billing>;

@Schema({ timestamps: true, collection: COLLECTIONS.BILLING })
export class Billing {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Subscription" }) subscriptionId?: string;
  @Prop({ required: true }) invoiceNumber!: string;
  @Prop({ required: true, min: 0 }) amount!: number;
  @Prop({ default: "USD", uppercase: true }) currency!: string;
  @Prop({ ...stringEnum(BillingStatus), default: BillingStatus.DRAFT }) status!: BillingStatus;
  @Prop() dueDate?: Date;
  @Prop() paidAt?: Date;
  @Prop() externalId?: string;
  @Prop({ type: [BillingLineItemSchema], default: [] }) lineItems!: BillingLineItem[];
}

export const BillingSchema = SchemaFactory.createForClass(Billing);

addTenantIndexes(BillingSchema, [
  { status: 1 },
  { dueDate: 1 },
]);
BillingSchema.index({ organizationId: 1, invoiceNumber: 1 }, { unique: true });
