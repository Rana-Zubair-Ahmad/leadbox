import { IntentLabel } from "@leadbox/shared";

/** One message in the conversation being judged. */
export interface ConversationMessage {
  /** "customer" = the lead; "agent" = the business replying. */
  role: "customer" | "agent";
  text: string;
}

/** What a classifier returns for one conversation. */
export interface IntentPrediction {
  label: IntentLabel;
  score: number;
  reason: string;
  nextAction: string;
  language: IntentLanguage;
  /** Short phrases from the chat that drove the decision (e.g. "asked for site visit"). */
  signals: string[];
}

export const INTENT_LANGUAGES = ["english", "urdu", "roman_urdu", "mixed", "other"] as const;
export type IntentLanguage = (typeof INTENT_LANGUAGES)[number];

/** Cost and speed of one classification, used by the eval and logs. */
export interface ClassificationUsage {
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

export interface ClassificationResult {
  prediction: IntentPrediction;
  usage: ClassificationUsage;
  /** Model that actually answered (may differ from the requested one after a fallback). */
  model: string;
  promptVersion: string;
}

/** Anything that can judge a conversation: the Claude classifier or the rules baseline. */
export interface IntentClassifier {
  readonly name: string;
  classify(messages: ConversationMessage[]): Promise<ClassificationResult>;
}

/**
 * Score band for each label. The model picks the label; the score is clamped into
 * the label's band so the two can never disagree (e.g. "cold" with score 90).
 */
export const SCORE_BANDS: Record<IntentLabel, { min: number; max: number }> = {
  [IntentLabel.HOT]: { min: 75, max: 100 },
  [IntentLabel.WARM]: { min: 45, max: 74 },
  [IntentLabel.COLD]: { min: 15, max: 44 },
  [IntentLabel.NOT_INTERESTED]: { min: 0, max: 14 },
};

export function clampScoreToLabel(label: IntentLabel, score: number): number {
  const band = SCORE_BANDS[label];
  const rounded = Number.isFinite(score) ? Math.round(score) : Math.round((band.min + band.max) / 2);
  return Math.min(band.max, Math.max(band.min, rounded));
}

/** Thrown when the model declines or returns something we cannot use. */
export class IntentClassificationError extends Error {
  constructor(
    message: string,
    readonly reason: "refusal" | "max_tokens" | "invalid_output" | "empty_conversation",
  ) {
    super(message);
    this.name = "IntentClassificationError";
  }
}
