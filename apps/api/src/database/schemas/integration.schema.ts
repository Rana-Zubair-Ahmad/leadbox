import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, IntegrationProvider } from "@leadbox/shared";
import { addTenantIndexes, stringEnum } from "./common/schema.helpers";

export type IntegrationDocument = HydratedDocument<Integration>;

@Schema({ timestamps: true, collection: COLLECTIONS.INTEGRATIONS })
export class Integration {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ ...stringEnum(IntegrationProvider), required: true }) provider!: IntegrationProvider;
  @Prop({ required: true, trim: true }) name!: string;
  @Prop({ default: false }) isActive!: boolean;
  @Prop({ type: MongooseSchema.Types.Mixed, default: {}, select: false }) credentials!: Record<string, string>;
  @Prop({ type: MongooseSchema.Types.Mixed, default: {} }) settings!: Record<string, unknown>;
  @Prop() lastSyncAt?: Date;
}

export const IntegrationSchema = SchemaFactory.createForClass(Integration);

addTenantIndexes(IntegrationSchema, [
  { provider: 1 },
  { isActive: 1 },
]);
IntegrationSchema.index({ organizationId: 1, provider: 1 }, { unique: true });
