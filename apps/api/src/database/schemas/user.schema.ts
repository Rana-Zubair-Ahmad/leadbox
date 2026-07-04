import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, UserStatus } from "@leadbox/shared";
import { addSoftDelete, addTenantIndexes, excludeSoftDeleted, stringEnum } from "./common/schema.helpers";

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true, collection: COLLECTIONS.USERS })
export class User {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ required: true, lowercase: true, trim: true }) email!: string;
  @Prop({ select: false }) passwordHash?: string;
  @Prop({ required: true, trim: true }) firstName!: string;
  @Prop({ trim: true, default: "" }) lastName!: string;
  @Prop() avatarUrl?: string;
  @Prop() phone?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Role", required: true }) roleId!: string;
  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: "Team" }], default: [] })
  teamIds!: string[];
  @Prop({ ...stringEnum(UserStatus), default: UserStatus.INVITED }) status!: UserStatus;
  @Prop() lastLoginAt?: Date;
  @Prop() emailVerifiedAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);

addSoftDelete(UserSchema);
excludeSoftDeleted(UserSchema);
addTenantIndexes(UserSchema, [
  { email: 1 },
  { status: 1 },
  { roleId: 1 },
]);
UserSchema.index({ organizationId: 1, email: 1 }, { unique: true });
