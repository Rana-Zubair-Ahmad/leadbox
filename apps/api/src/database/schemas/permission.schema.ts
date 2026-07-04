import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";
import { COLLECTIONS } from "@leadbox/shared";

export type PermissionDocument = HydratedDocument<Permission>;

/** Global permission catalog — not tenant-scoped. Seeded once at deploy. */
@Schema({ timestamps: true, collection: COLLECTIONS.PERMISSIONS })
export class Permission {
  @Prop({ required: true }) key!: string;
  @Prop({ required: true }) resource!: string;
  @Prop({ required: true }) action!: string;
  @Prop({ required: true }) description!: string;
}

export const PermissionSchema = SchemaFactory.createForClass(Permission);

PermissionSchema.index({ key: 1 }, { unique: true });
PermissionSchema.index({ resource: 1, action: 1 });
