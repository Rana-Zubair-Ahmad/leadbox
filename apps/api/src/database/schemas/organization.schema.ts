import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";
import { COLLECTIONS } from "@leadbox/shared";
import { Address, AddressSchema } from "./common/embedded.schema";

export type OrganizationDocument = HydratedDocument<Organization>;

@Schema({ timestamps: true, collection: COLLECTIONS.ORGANIZATIONS })
export class Organization {
  @Prop({ required: true, trim: true }) name!: string;
  @Prop({ required: true, lowercase: true, trim: true }) slug!: string;
  @Prop() logoUrl?: string;
  @Prop() website?: string;
  @Prop() phone?: string;
  @Prop({ lowercase: true, trim: true }) email?: string;
  @Prop({ type: AddressSchema }) address?: Address;
  @Prop({ default: "UTC" }) timezone!: string;
  @Prop({ default: "en" }) locale!: string;
  @Prop({ default: true }) isActive!: boolean;
}

export const OrganizationSchema = SchemaFactory.createForClass(Organization);

OrganizationSchema.index({ slug: 1 }, { unique: true });
OrganizationSchema.index({ isActive: 1 });
