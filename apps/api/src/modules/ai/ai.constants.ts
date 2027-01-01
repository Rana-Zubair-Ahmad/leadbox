export const LEAD_SCORING_QUEUE = "lead-scoring";

/** Nest injection token for the active IntentClassifier. */
export const INTENT_CLASSIFIER = Symbol("INTENT_CLASSIFIER");

/**
 * Which classifier to use (env AI_INTENT_PROVIDER):
 *  - auto (default): Claude when ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN is set, otherwise rules
 *  - anthropic: always Claude (also works with an `ant auth login` profile)
 *  - rules: keyword baseline only
 *  - off: no automatic scoring
 */
export type IntentProviderSetting = "auto" | "anthropic" | "rules" | "off";

/** Nest injection token for the active LeadExtractor (follows AI_INTENT_PROVIDER). */
export const LEAD_EXTRACTOR = Symbol("LEAD_EXTRACTOR");

/** Nest injection token for the ReplyAgent that answers customers (follows AI_INTENT_PROVIDER; null when off). */
export const REPLY_AGENT = Symbol("REPLY_AGENT");

/** Nest injection tokens for the assistant's Claude client (null when not configured) and model id. */
export const ASSISTANT_CLIENT = Symbol("ASSISTANT_CLIENT");
export const ASSISTANT_MODEL = Symbol("ASSISTANT_MODEL");
