import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, DealStatus } from "@leadbox/shared";
import { addSoftDelete, addTenantIndexes, excludeSoftDeleted, stringEnum } from "./common/schema.helpers";

export type DealDocument = HydratedDocument<Deal>;

@Schema({ timestamps: true, collection: COLLECTIONS.DEALS })
export class Deal {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Customer", required: true }) customerId!: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Lead" }) leadId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Pipeline", required: true }) pipelineId!: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Stage", required: true }) stageId!: string;
  @Prop({ required: true, trim: true }) title!: string;
  @Prop({ required: true, min: 0 }) value!: number;
  @Prop({ default: "USD", uppercase: true }) currency!: string;
  @Prop({ ...stringEnum(DealStatus), default: DealStatus.OPEN }) status!: DealStatus;
  @Prop({ min: 0, max: 100, default: 0 }) probability!: number;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User" }) assignedTo?: string;
  @Prop() expectedCloseDate?: Date;
  @Prop() closedAt?: Date;
  @Prop() lostReason?: string;
}

export const DealSchema = SchemaFactory.createForClass(Deal);

addSoftDelete(DealSchema);
excludeSoftDeleted(DealSchema);
addTenantIndexes(DealSchema, [
  { customerId: 1 },
  { pipelineId: 1, stageId: 1 },
  { status: 1 },
  { assignedTo: 1 },
  { expectedCloseDate: 1 },
]);
