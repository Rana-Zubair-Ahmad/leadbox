import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { ActivityType, COLLECTIONS } from "@leadbox/shared";
import { addTenantIndexes, stringEnum } from "./common/schema.helpers";

export type ActivityDocument = HydratedDocument<Activity>;

/** Immutable timeline event — never updated or soft-deleted. */
@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: COLLECTIONS.ACTIVITIES })
export class Activity {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ ...stringEnum(ActivityType), required: true }) type!: ActivityType;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User" }) actorId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Lead" }) leadId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Customer" }) customerId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Deal" }) dealId?: string;
  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  metadata!: Record<string, unknown>;
}

export const ActivitySchema = SchemaFactory.createForClass(Activity);

addTenantIndexes(ActivitySchema, [
  { leadId: 1, createdAt: -1 },
  { customerId: 1, createdAt: -1 },
  { dealId: 1, createdAt: -1 },
  { type: 1, createdAt: -1 },
  { actorId: 1 },
]);
