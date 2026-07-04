import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, LeadSource } from "@leadbox/shared";
import { addTenantIndexes, stringEnum } from "./common/schema.helpers";

export type SettingsDocument = HydratedDocument<Settings>;

@Schema({ _id: false })
export class LeadDefaults {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Pipeline" }) pipelineId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Stage" }) stageId?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User" }) assignTo?: string;
  @Prop({ ...stringEnum(LeadSource) }) source?: LeadSource;
}

export const LeadDefaultsSchema = SchemaFactory.createForClass(LeadDefaults);

@Schema({ _id: false })
export class NotificationSettings {
  @Prop({ default: true }) emailEnabled!: boolean;
  @Prop({ default: true }) pushEnabled!: boolean;
  @Prop({ default: true }) whatsappEnabled!: boolean;
}

export const NotificationSettingsSchema = SchemaFactory.createForClass(NotificationSettings);

@Schema({ _id: false })
export class BusinessHours {
  @Prop({ default: "UTC" }) timezone!: string;
  @Prop({ type: [Number], default: [1, 2, 3, 4, 5] }) days!: number[];
  @Prop({ default: "09:00" }) startTime!: string;
  @Prop({ default: "17:00" }) endTime!: string;
}

export const BusinessHoursSchema = SchemaFactory.createForClass(BusinessHours);

@Schema({ _id: false })
export class BrandingSettings {
  @Prop() primaryColor?: string;
  @Prop() logoUrl?: string;
}

export const BrandingSettingsSchema = SchemaFactory.createForClass(BrandingSettings);

/** One settings document per organization. */
@Schema({ timestamps: true, collection: COLLECTIONS.SETTINGS })
export class Settings {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: LeadDefaultsSchema, default: () => ({}) }) leadDefaults!: LeadDefaults;
  @Prop({ type: NotificationSettingsSchema, default: () => ({}) }) notifications!: NotificationSettings;
  @Prop({ type: BusinessHoursSchema, default: () => ({}) }) businessHours!: BusinessHours;
  @Prop({ type: BrandingSettingsSchema, default: () => ({}) }) branding!: BrandingSettings;
  @Prop({ type: MongooseSchema.Types.Mixed, default: {} }) features!: Record<string, boolean>;
}

export const SettingsSchema = SchemaFactory.createForClass(Settings);

addTenantIndexes(SettingsSchema, []);
SettingsSchema.index({ organizationId: 1 }, { unique: true });
