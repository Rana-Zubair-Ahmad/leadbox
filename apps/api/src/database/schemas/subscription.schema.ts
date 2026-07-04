import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, SubscriptionStatus } from "@leadbox/shared";
import { addTenantIndexes, stringEnum } from "./common/schema.helpers";

export type SubscriptionDocument = HydratedDocument<Subscription>;

@Schema({ timestamps: true, collection: COLLECTIONS.SUBSCRIPTIONS })
export class Subscription {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ required: true }) planId!: string;
  @Prop({ required: true }) planName!: string;
  @Prop({ ...stringEnum(SubscriptionStatus), default: SubscriptionStatus.TRIALING }) status!: SubscriptionStatus;
  @Prop({ default: 1, min: 1 }) seats!: number;
  @Prop() trialEndsAt?: Date;
  @Prop({ required: true }) currentPeriodStart!: Date;
  @Prop({ required: true }) currentPeriodEnd!: Date;
  @Prop() cancelledAt?: Date;
  @Prop() externalId?: string;
}

export const SubscriptionSchema = SchemaFactory.createForClass(Subscription);

addTenantIndexes(SubscriptionSchema, [{ status: 1 }]);
SubscriptionSchema.index({ organizationId: 1 }, { unique: true });
