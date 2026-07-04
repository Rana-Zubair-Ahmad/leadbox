import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS } from "@leadbox/shared";
import { addTenantIndexes } from "./common/schema.helpers";

export type NoteDocument = HydratedDocument<Note>;

@Schema({ timestamps: true, collection: COLLECTIONS.NOTES })
export class Note {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Lead" }) leadId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Customer" }) customerId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Deal" }) dealId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User", required: true }) authorId!: string;
  @Prop({ required: true }) content!: string;
  @Prop({ default: false }) isPinned!: boolean;
}

export const NoteSchema = SchemaFactory.createForClass(Note);

addTenantIndexes(NoteSchema, [
  { leadId: 1, createdAt: -1 },
  { customerId: 1, createdAt: -1 },
  { dealId: 1, createdAt: -1 },
  { authorId: 1 },
]);
