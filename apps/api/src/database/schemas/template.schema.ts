import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, TemplateType } from "@leadbox/shared";
import { addSoftDelete, addTenantIndexes, excludeSoftDeleted, stringEnum } from "./common/schema.helpers";

export type TemplateDocument = HydratedDocument<Template>;

@Schema({ timestamps: true, collection: COLLECTIONS.TEMPLATES })
export class Template {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ required: true, trim: true }) name!: string;
  @Prop({ ...stringEnum(TemplateType), required: true }) type!: TemplateType;
  @Prop() subject?: string;
  @Prop({ required: true }) body!: string;
  @Prop({ type: [String], default: [] }) variables!: string[];
  @Prop() externalId?: string;
  @Prop({ default: false }) isApproved!: boolean;
  @Prop({ default: "en" }) language!: string;
}

export const TemplateSchema = SchemaFactory.createForClass(Template);

addSoftDelete(TemplateSchema);
excludeSoftDeleted(TemplateSchema);
addTenantIndexes(TemplateSchema, [
  { type: 1 },
  { name: 1 },
  { externalId: 1 },
]);
