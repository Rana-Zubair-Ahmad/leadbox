import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, Priority, TaskStatus } from "@leadbox/shared";
import { addSoftDelete, addTenantIndexes, excludeSoftDeleted, stringEnum } from "./common/schema.helpers";

export type TaskDocument = HydratedDocument<Task>;

@Schema({ timestamps: true, collection: COLLECTIONS.TASKS })
export class Task {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ required: true, trim: true }) title!: string;
  @Prop() description?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Lead" }) leadId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Customer" }) customerId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Deal" }) dealId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User", required: true }) assignedTo!: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User", required: true }) createdBy!: string;
  @Prop({ ...stringEnum(TaskStatus), default: TaskStatus.PENDING }) status!: TaskStatus;
  @Prop({ ...stringEnum(Priority), default: Priority.MEDIUM }) priority!: Priority;
  @Prop() dueAt?: Date;
  @Prop() completedAt?: Date;
}

export const TaskSchema = SchemaFactory.createForClass(Task);

addSoftDelete(TaskSchema);
excludeSoftDeleted(TaskSchema);
addTenantIndexes(TaskSchema, [
  { assignedTo: 1, status: 1, dueAt: 1 },
  { leadId: 1 },
  { status: 1, dueAt: 1 },
]);
