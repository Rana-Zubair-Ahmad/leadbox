import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, NotificationType } from "@leadbox/shared";
import { addTenantIndexes, stringEnum } from "./common/schema.helpers";

export type NotificationDocument = HydratedDocument<Notification>;

@Schema({ timestamps: true, collection: COLLECTIONS.NOTIFICATIONS })
export class Notification {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User", required: true }) userId!: string;
  @Prop({ ...stringEnum(NotificationType), required: true }) type!: NotificationType;
  @Prop({ required: true }) title!: string;
  @Prop({ required: true }) body!: string;
  @Prop() link?: string;
  @Prop({ default: false }) isRead!: boolean;
  @Prop() readAt?: Date;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);

addTenantIndexes(NotificationSchema, [
  { userId: 1, isRead: 1, createdAt: -1 },
  { type: 1 },
]);
