import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Schema as MongooseSchema } from "mongoose";

@Schema({ _id: false })
export class Address {
  @Prop() line1?: string;
  @Prop() line2?: string;
  @Prop() city?: string;
  @Prop() state?: string;
  @Prop() postalCode?: string;
  @Prop() country?: string;
}

export const AddressSchema = SchemaFactory.createForClass(Address);

@Schema({ _id: false })
export class CustomField {
  @Prop({ required: true }) key!: string;
  @Prop({ required: true }) label!: string;
  @Prop({ type: MongooseSchema.Types.Mixed }) value!: string | number | boolean | null;
  @Prop({ type: String, enum: ["text", "number", "boolean", "date", "select"], default: "text" })
  type!: string;
}

export const CustomFieldSchema = SchemaFactory.createForClass(CustomField);

@Schema({ _id: false })
export class Tag {
  @Prop({ required: true }) name!: string;
  @Prop() color?: string;
}

export const TagSchema = SchemaFactory.createForClass(Tag);

@Schema({ _id: false })
export class Attachment {
  @Prop({ required: true }) key!: string;
  @Prop({ required: true }) filename!: string;
  @Prop({ required: true }) mimeType!: string;
  @Prop({ required: true }) sizeBytes!: number;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User", required: true }) uploadedBy!: string;
  @Prop({ default: Date.now }) uploadedAt!: Date;
}

export const AttachmentSchema = SchemaFactory.createForClass(Attachment);

@Schema({ _id: false })
export class BillingLineItem {
  @Prop({ required: true }) description!: string;
  @Prop({ required: true }) amount!: number;
  @Prop({ default: 1 }) quantity!: number;
}

export const BillingLineItemSchema = SchemaFactory.createForClass(BillingLineItem);
