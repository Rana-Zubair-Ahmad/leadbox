import { KnownLeadDetails } from "../extract/extraction.types";
import { ClassificationUsage, ConversationMessage } from "../intent/intent.types";

export interface ReplyInput {
  businessName: string;
  messages: ConversationMessage[];
  known: KnownLeadDetails;
}

export interface ReplyResult {
  /** Null when no answer is needed (a plain "ok, thanks", or the customer asked to stop). */
  reply: string | null;
  usage: ClassificationUsage;
  model: string;
  promptVersion: string;
}

/** Writes the next WhatsApp message to a customer: Claude, or a rules baseline without an API key. */
export interface ReplyAgent {
  readonly name: string;
  reply(input: ReplyInput): Promise<ReplyResult>;
}
