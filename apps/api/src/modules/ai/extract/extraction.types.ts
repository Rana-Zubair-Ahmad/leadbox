import { ExtractedBudget } from "@leadbox/shared";
import { ClassificationUsage, ConversationMessage, IntentPrediction } from "../intent/intent.types";

/** Lead details read from the conversation by a model or by rules. */
export interface ExtractedFields {
  name: string | null;
  budget: ExtractedBudget | null;
  requirement: string | null;
  location: string | null;
  timeline: string | null;
}

/** The same details as plain text, as shown on the lead. Null means the customer has not said. */
export type KnownLeadDetails = Record<"name" | "requirement" | "location" | "timeline" | "budget", string | null>;

export interface ExtractionInput {
  messages: ConversationMessage[];
  /** How the customer appears in the chat (contact name or phone number). */
  customerLabel: string;
}

export interface ExtractionRunResult {
  fields: ExtractedFields;
  prediction: IntentPrediction;
  usage: ClassificationUsage;
  model: string;
  promptVersion: string;
}

/** Anything that can extract lead details from a chat: Claude or the rules baseline. */
export interface LeadExtractor {
  readonly name: string;
  extract(input: ExtractionInput): Promise<ExtractionRunResult>;
}
