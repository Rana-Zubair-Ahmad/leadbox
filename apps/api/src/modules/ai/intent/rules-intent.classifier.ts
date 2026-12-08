import { IntentLabel } from "@leadbox/shared";
import {
  ClassificationResult,
  clampScoreToLabel,
  ConversationMessage,
  IntentClassificationError,
  IntentClassifier,
  IntentLanguage,
} from "./intent.types";

export const RULES_VERSION = "rules-v1";

/**
 * Keyword baseline. Two jobs:
 *  1. A yardstick: the LLM is only worth its cost if it clearly beats this on the eval.
 *  2. A fallback: lets the feature work in development without AI credentials.
 * Deliberately simple — it has no understanding of context or negation.
 */
const KEYWORDS: Record<Exclude<IntentLabel, IntentLabel.COLD>, string[]> = {
  [IntentLabel.NOT_INTERESTED]: [
    "not interested", "no thanks", "no thank you", "stop", "unsubscribe", "wrong number",
    "don't message", "dont message", "do not message", "spam", "already bought", "already purchased",
    "nahi chahiye", "nahin chahiye", "zaroorat nahi", "zarurat nahi", "mat karo", "band karo",
    "ghalat number", "galat number", "interest nahi",
    "نہیں چاہیے", "ضرورت نہیں", "غلط نمبر", "میسج نہ کریں",
  ],
  [IntentLabel.HOT]: [
    "book", "booking", "visit", "site visit", "appointment", "when can i come", "today", "tomorrow",
    "advance", "token money", "payment", "pay", "deal done", "final", "confirm", "send account",
    "kal aa", "aaj aa", "aa jata", "aa jaun", "aa jaunga", "milte hain", "visit kar", "book kar",
    "payment kar", "final kar", "pakka",
    "بک", "وزٹ", "کل آ", "آج آ", "پیمنٹ", "فائنل",
  ],
  [IntentLabel.WARM]: [
    "price", "rate", "cost", "how much", "details", "detail", "brochure", "available", "availability",
    "location", "size", "installment", "instalment", "options", "more info", "send info", "interested",
    "kitne", "kitna", "qeemat", "keemat", "rate kya", "kahan", "details bhej", "bhejain", "bhej dein",
    "dikhayen", "kisht", "qist",
    "قیمت", "کتنے", "کتنا", "تفصیل", "قسط", "کہاں",
  ],
};

const SCORES: Record<IntentLabel, number> = {
  [IntentLabel.HOT]: 82,
  [IntentLabel.WARM]: 58,
  [IntentLabel.COLD]: 28,
  [IntentLabel.NOT_INTERESTED]: 5,
};

function detectLanguage(text: string): IntentLanguage {
  const hasUrduScript = /[؀-ۿ]/.test(text);
  const hasLatin = /[a-z]/i.test(text);
  const romanUrdu = /\b(hai|hain|kya|nahi|nahin|ji|aap|mujhe|kitne|kitna|bhai|kar|karo|chahiye|bhej)\b/i.test(text);
  if (hasUrduScript && hasLatin) return "mixed";
  if (hasUrduScript) return "urdu";
  if (romanUrdu) return "roman_urdu";
  return hasLatin ? "english" : "other";
}

function matches(text: string, words: string[]): string[] {
  return words.filter((w) => text.includes(w));
}

export class RulesIntentClassifier implements IntentClassifier {
  readonly name = RULES_VERSION;

  async classify(messages: ConversationMessage[]): Promise<ClassificationResult> {
    const started = Date.now();
    const customer = messages.filter((m) => m.role === "customer" && m.text.trim());
    if (customer.length === 0) {
      throw new IntentClassificationError("No customer messages to judge", "empty_conversation");
    }

    // Weight the customer's latest messages most: their current position matters.
    const latest = customer.slice(-3).map((m) => m.text.toLowerCase()).join(" \n ");
    const all = customer.map((m) => m.text.toLowerCase()).join(" \n ");

    let label: IntentLabel = IntentLabel.COLD;
    let signals: string[] = [];
    for (const candidate of [IntentLabel.NOT_INTERESTED, IntentLabel.HOT, IntentLabel.WARM] as const) {
      const hits = matches(latest, KEYWORDS[candidate]);
      if (hits.length > 0) {
        label = candidate;
        signals = hits;
        break;
      }
    }

    const reasons: Record<IntentLabel, string> = {
      [IntentLabel.HOT]: "Customer used commitment words such as booking, visit or payment.",
      [IntentLabel.WARM]: "Customer asked about price, details or availability.",
      [IntentLabel.COLD]: "No clear interest keywords in the customer's recent messages.",
      [IntentLabel.NOT_INTERESTED]: "Customer used decline or stop words.",
    };
    const nextActions: Record<IntentLabel, string> = {
      [IntentLabel.HOT]: "Call today to confirm the next step.",
      [IntentLabel.WARM]: "Send the requested details and follow up in two days.",
      [IntentLabel.COLD]: "Send one follow-up; drop if there is no reply.",
      [IntentLabel.NOT_INTERESTED]: "Stop messaging and close the lead.",
    };

    return {
      prediction: {
        label,
        score: clampScoreToLabel(label, SCORES[label]),
        reason: reasons[label],
        nextAction: nextActions[label],
        language: detectLanguage(all),
        signals: signals.slice(0, 4),
      },
      usage: { inputTokens: 0, outputTokens: 0, latencyMs: Date.now() - started },
      model: RULES_VERSION,
      promptVersion: RULES_VERSION,
    };
  }
}
