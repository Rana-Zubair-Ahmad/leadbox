import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS } from "@leadbox/shared";
import {
  Address,
  AddressSchema,
  CustomField,
  CustomFieldSchema,
  Tag,
  TagSchema,
} from "./common/embedded.schema";
import { addSoftDelete, addTenantIndexes, excludeSoftDeleted } from "./common/schema.helpers";

export type CustomerDocument = HydratedDocument<Customer>;

@Schema({ timestamps: true, collection: COLLECTIONS.CUSTOMERS })
export class Customer {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ required: true, trim: true }) name!: string;
  @Prop({ lowercase: true, trim: true }) email?: string;
  @Prop({ trim: true }) phone?: string;
  @Prop() website?: string;
  @Prop() industry?: string;
  @Prop({ type: AddressSchema }) address?: Address;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User" }) assignedTo?: string;
  @Prop({ type: [TagSchema], default: [] }) tags!: Tag[];
  @Prop({ type: [CustomFieldSchema], default: [] }) customFields!: CustomField[];
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Lead" }) leadId?: string;
  @Prop({ default: 0, min: 0 }) lifetimeValue!: number;
  @Prop({ default: "USD", uppercase: true }) currency!: string;
}

export const CustomerSchema = SchemaFactory.createForClass(Customer);

addSoftDelete(CustomerSchema);
excludeSoftDeleted(CustomerSchema);
addTenantIndexes(CustomerSchema, [
  { name: 1 },
  { email: 1 },
  { assignedTo: 1 },
  { leadId: 1 },
]);
CustomerSchema.index(
  { organizationId: 1, name: "text", email: "text", phone: "text" },
  { name: "customer_text_search" },
);
