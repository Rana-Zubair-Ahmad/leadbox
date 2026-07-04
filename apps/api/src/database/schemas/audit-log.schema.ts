import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { AuditAction, COLLECTIONS } from "@leadbox/shared";
import { addTenantIndexes, stringEnum } from "./common/schema.helpers";

export type AuditLogDocument = HydratedDocument<AuditLog>;

/** Immutable audit trail — append-only, never updated or deleted. */
@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: COLLECTIONS.AUDIT_LOGS })
export class AuditLog {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User" }) userId?: string;
  @Prop({ ...stringEnum(AuditAction), required: true }) action!: AuditAction;
  @Prop({ required: true }) resource!: string;
  @Prop() resourceId?: string;
  @Prop({ type: MongooseSchema.Types.Mixed }) changes?: Record<string, unknown>;
  @Prop() ipAddress?: string;
  @Prop() userAgent?: string;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);

addTenantIndexes(AuditLogSchema, [
  { userId: 1, createdAt: -1 },
  { resource: 1, resourceId: 1, createdAt: -1 },
  { action: 1, createdAt: -1 },
]);
