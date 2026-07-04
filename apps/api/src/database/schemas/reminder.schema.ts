import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, ReminderStatus } from "@leadbox/shared";
import { addTenantIndexes, stringEnum } from "./common/schema.helpers";

export type ReminderDocument = HydratedDocument<Reminder>;

@Schema({ timestamps: true, collection: COLLECTIONS.REMINDERS })
export class Reminder {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Lead" }) leadId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Customer" }) customerId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Deal" }) dealId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Task" }) taskId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User", required: true }) userId!: string;
  @Prop({ required: true, trim: true }) title!: string;
  @Prop() message?: string;
  @Prop({ required: true }) remindAt!: Date;
  @Prop({ ...stringEnum(ReminderStatus), default: ReminderStatus.SCHEDULED }) status!: ReminderStatus;
  @Prop() sentAt?: Date;
}

export const ReminderSchema = SchemaFactory.createForClass(Reminder);

addTenantIndexes(ReminderSchema, [
  { userId: 1, remindAt: 1, status: 1 },
  { leadId: 1 },
  { status: 1, remindAt: 1 },
]);
