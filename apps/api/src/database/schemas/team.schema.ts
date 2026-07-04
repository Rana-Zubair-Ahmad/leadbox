import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS } from "@leadbox/shared";
import { addSoftDelete, addTenantIndexes, excludeSoftDeleted } from "./common/schema.helpers";

export type TeamDocument = HydratedDocument<Team>;

@Schema({ timestamps: true, collection: COLLECTIONS.TEAMS })
export class Team {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ required: true, trim: true }) name!: string;
  @Prop() description?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User" }) leaderId?: string;
}

export const TeamSchema = SchemaFactory.createForClass(Team);

addSoftDelete(TeamSchema);
excludeSoftDeleted(TeamSchema);
addTenantIndexes(TeamSchema, [{ name: 1 }]);
