import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS } from "@leadbox/shared";
import { addTenantIndexes } from "./common/schema.helpers";

export type RoleDocument = HydratedDocument<Role>;

@Schema({ timestamps: true, collection: COLLECTIONS.ROLES })
export class Role {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ required: true, trim: true }) name!: string;
  @Prop({ required: true, lowercase: true, trim: true }) slug!: string;
  @Prop() description?: string;
  @Prop({ type: [String], default: [] }) permissionKeys!: string[];
  @Prop({ default: false }) isSystem!: boolean;
}

export const RoleSchema = SchemaFactory.createForClass(Role);

addTenantIndexes(RoleSchema, [{ slug: 1 }]);
RoleSchema.index({ organizationId: 1, slug: 1 }, { unique: true });
