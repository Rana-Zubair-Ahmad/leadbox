import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS } from "@leadbox/shared";
import { addSoftDelete, addTenantIndexes, excludeSoftDeleted } from "./common/schema.helpers";

export type ContactDocument = HydratedDocument<Contact>;

@Schema({ timestamps: true, collection: COLLECTIONS.CONTACTS })
export class Contact {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Customer" }) customerId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Lead" }) leadId?: string;
  @Prop({ required: true, trim: true }) firstName!: string;
  @Prop({ trim: true }) lastName?: string;
  @Prop({ lowercase: true, trim: true }) email?: string;
  @Prop({ trim: true }) phone?: string;
  @Prop({ trim: true }) title?: string;
  @Prop({ default: false }) isPrimary!: boolean;
}

export const ContactSchema = SchemaFactory.createForClass(Contact);

addSoftDelete(ContactSchema);
excludeSoftDeleted(ContactSchema);
addTenantIndexes(ContactSchema, [
  { customerId: 1 },
  { leadId: 1 },
  { email: 1 },
]);
