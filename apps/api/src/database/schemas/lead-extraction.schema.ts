import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema } from "mongoose";
import { COLLECTIONS, ExtractedLeadData, IntentSource } from "@leadbox/shared";
import { addTenantIndexes, stringEnum } from "./common/schema.helpers";

export type LeadExtractionDocument = HydratedDocument<LeadExtraction>;

/**
 * One run of the lead extractor on a pasted WhatsApp chat: the parsed messages,
 * what was extracted, and which model and prompt produced it. Kept so results
 * can be audited, re-scored, and later reviewed as labelled eval data.
 */
@Schema({ timestamps: true, collection: COLLECTIONS.LEAD_EXTRACTIONS })
export class LeadExtraction {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Organization", required: true })
  organizationId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Lead", required: true }) leadId!: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "User", required: true }) createdBy!: string;
  /** True when this run created the lead; false when it updated an existing one. */
  @Prop({ default: false }) createdLead!: boolean;

  @Prop({ required: true }) customerName!: string;
  @Prop({ type: [String], default: [] }) participants!: string[];
  @Prop({ required: true }) format!: string;
  @Prop({
    type: [{ _id: false, role: String, sender: String, text: String, timestamp: String }],
    default: [],
  })
  messages!: Array<{ role: "customer" | "agent"; sender: string; text: string; timestamp?: string }>;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true }) data!: ExtractedLeadData;
  @Prop({ ...stringEnum(IntentSource), required: true }) source!: IntentSource;
  @Prop({ required: true }) model!: string;
  @Prop({ required: true }) promptVersion!: string;
  @Prop({ type: MongooseSchema.Types.Mixed }) usage?: {
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
  };
}

export const LeadExtractionSchema = SchemaFactory.createForClass(LeadExtraction);

addTenantIndexes(LeadExtractionSchema, [{ leadId: 1, createdAt: -1 }, { createdAt: -1 }]);
