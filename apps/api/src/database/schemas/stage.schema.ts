import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS } from "@leadbox/shared";
import { addSoftDelete, addTenantIndexes, excludeSoftDeleted } from "./common/schema.helpers";

export type StageDocument = HydratedDocument<Stage>;

@Schema({ timestamps: true, collection: COLLECTIONS.STAGES })
export class Stage {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Pipeline", required: true }) pipelineId!: string;
  @Prop({ required: true, trim: true }) name!: string;
  @Prop({ required: true, default: 0 }) order!: number;
  @Prop({ required: true, min: 0, max: 100, default: 0 }) probability!: number;
  @Prop() color?: string;
}

export const StageSchema = SchemaFactory.createForClass(Stage);

addSoftDelete(StageSchema);
excludeSoftDeleted(StageSchema);
addTenantIndexes(StageSchema, [{ pipelineId: 1, order: 1 }]);
