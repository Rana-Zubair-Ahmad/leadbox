import { UNKNOWN_CHAT_SENDER } from "@leadbox/shared";
import { RULES_VERSION, RulesIntentClassifier } from "../intent/rules-intent.classifier";
import { parseBudget } from "./budget";
import { ExtractionInput, ExtractionRunResult, LeadExtractor } from "./extraction.types";

/**
 * Keyword/regex baseline for extraction: works without an API key and is the
 * yardstick for the Claude extractor. It only finds details written in common
 * patterns ("my name is…", "10 marla", "50 lakh", "in DHA Phase 6").
 */

const NAME_PATTERNS = [
  /\b(?:my name is|this is|i am|i'm)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/,
  /\b(?:mera naam|mera name|main)\s+([A-Za-z]+(?:\s[A-Za-z]+)?)\s+(?:hai|hoon|hun|hu)\b/i,
];
const REQUIREMENT =
  /\b\d+(?:\.\d+)?\s?(?:marla|kanal|sq\.?\s?ft|square feet|sq\.?\s?yd|yards?|bed(?:room)?s?|bhk|kw|seater)\b[^.?!,\n]{0,40}/i;
const LOCATION = /\b(?:in|at|near|located in)\s+((?:[A-Z][\w-]*|\d+)(?:\s(?:[A-Z][\w-]*|\d+)){0,4})/;
const TIMELINE =
  /\b(today|tomorrow|tonight|this week|next week|this month|next month|this year|after eid|aaj|kal|parson|is hafte|agle hafte|is mahine|agle mahine|january|february|march|april|may|june|july|august|september|october|november|december)\b/i;
const PHONE_LABEL = /^\+?[\d\s()-]{7,}$/;
/** Words that follow "I am" / "main … hoon" but are not names. */
const NOT_NAMES = new Set([
  "interested", "ready", "busy", "fine", "good", "looking", "from", "here", "not", "also", "still", "the",
  "theek", "thik", "aap", "abhi", "bhi", "free", "available", "sure", "confused", "waiting", "planning",
]);

function capitalise(name: string): string {
  return name.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

function firstMatch(texts: string[], regex: RegExp, group = 0): string | null {
  for (const t of texts) {
    const m = t.match(regex);
    if (m?.[group]) return m[group].trim();
  }
  return null;
}

export class RulesLeadExtractor implements LeadExtractor {
  readonly name = RULES_VERSION;
  private readonly classifier = new RulesIntentClassifier();

  async extract({ messages, customerLabel }: ExtractionInput): Promise<ExtractionRunResult> {
    // Throws empty_conversation when the customer never wrote anything.
    const classified = await this.classifier.classify(messages);
    const customer = messages.filter((m) => m.role === "customer").map((m) => m.text);

    const statedName = NAME_PATTERNS.map((p) => firstMatch(customer, p, 1)).find(
      (n): n is string => Boolean(n) && !NOT_NAMES.has(n!.split(/\s+/)[0].toLowerCase()),
    );
    const labelIsName = customerLabel !== UNKNOWN_CHAT_SENDER && !PHONE_LABEL.test(customerLabel);
    const timeline = firstMatch([...customer].reverse(), TIMELINE, 1);

    return {
      ...classified,
      fields: {
        // Contact labels often carry notes: "Bilal (DHA plot)" → "Bilal".
        name: statedName ? capitalise(statedName) : labelIsName ? customerLabel.replace(/\s*\([^)]*\)/g, "").trim() || null : null,
        budget: parseBudget(customer.join("\n")),
        requirement: firstMatch(customer, REQUIREMENT),
        location: firstMatch(customer, LOCATION, 1),
        timeline: timeline ? timeline.toLowerCase() : null,
      },
    };
  }
}
