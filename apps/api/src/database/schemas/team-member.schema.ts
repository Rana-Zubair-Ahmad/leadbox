import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS } from "@leadbox/shared";
import { addTenantIndexes } from "./common/schema.helpers";

export type TeamMemberDocument = HydratedDocument<TeamMember>;

@Schema({ timestamps: true, collection: COLLECTIONS.TEAM_MEMBERS })
export class TeamMember {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Team", required: true }) teamId!: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User", required: true }) userId!: string;
}

export const TeamMemberSchema = SchemaFactory.createForClass(TeamMember);

addTenantIndexes(TeamMemberSchema, [{ teamId: 1 }, { userId: 1 }]);
TeamMemberSchema.index({ organizationId: 1, teamId: 1, userId: 1 }, { unique: true });
