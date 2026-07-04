import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS } from "@leadbox/shared";
import { addSoftDelete, addTenantIndexes, excludeSoftDeleted } from "./common/schema.helpers";

export type PipelineDocument = HydratedDocument<Pipeline>;

@Schema({ timestamps: true, collection: COLLECTIONS.PIPELINES })
export class Pipeline {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ required: true, trim: true }) name!: string;
  @Prop() description?: string;
  @Prop({ default: false }) isDefault!: boolean;
  @Prop({ default: 0 }) order!: number;
}

export const PipelineSchema = SchemaFactory.createForClass(Pipeline);

addSoftDelete(PipelineSchema);
excludeSoftDeleted(PipelineSchema);
addTenantIndexes(PipelineSchema, [{ isDefault: 1 }, { order: 1 }]);
