import { IntentLabel } from "@leadbox/shared";
import { ConversationMessage, INTENT_LANGUAGES } from "../intent/intent.types";
import { maskPii } from "../intent/pii";
import { DATA_NOTE, escapeForPrompt, INTENT_GUIDE, OUTPUT_GUIDE, renderMessage } from "../intent/prompt";

/** Bump whenever the prompt or schema changes. */
export const EXTRACTION_PROMPT_VERSION = "extract-v1";

/** Name and budget are usually early in a chat and intent is late, so keep both ends. */
const KEEP_FIRST = 15;
const KEEP_LAST = 65;

const INTRO = `You read a WhatsApp conversation between a business (the agent) and a potential customer, pull out the customer's details, and judge how interested they are. The businesses are small and medium companies such as real estate agencies, car dealers, schools, clinics and travel agents. Customers often write in English, Urdu, Roman Urdu (Urdu in Latin letters, e.g. "kitne ka hai?") or a mix, with informal spelling.`;

const FIELD_GUIDE = `Extract these details about the customer only. Never guess: use an empty string (or mentioned=false for budget) when the conversation does not say.
- customer_name: the customer's name as they state it or as the chat labels them. If the label is only a phone number or "Customer" and they never give a name, leave it empty. Do not use the agent's name.
- requirement: what they want, in a short English phrase with the specifics they gave (e.g. "10 marla plot", "2-bed flat on rent", "Toyota Corolla 2020", "Umrah package for 4").
- location: the area, city or project they want, as written (e.g. "DHA Phase 6, Lahore").
- timeline: when they want to act, in their terms (e.g. "this month", "after Eid", "March 2027").
- budget: the customer's own budget or the price they accept. Convert amounts to full numbers: 1 lakh = 100000, 1 crore = 10000000, 1 million = 1000000, 80k = 80000. For a range set min and max; for "up to X" or "under X" set min to 0 and max to X; for a single figure set both to it. currency is an ISO code (PKR, USD, AED, SAR, INR) or empty if unclear; lakh and crore amounts in Pakistan are PKR. text is the customer's own words. A price quoted only by the agent is not the customer's budget unless the customer accepts it.`;

export const EXTRACTION_SYSTEM_PROMPT = [INTRO, FIELD_GUIDE, INTENT_GUIDE, OUTPUT_GUIDE, DATA_NOTE].join("\n\n");

/** Structured-output schema. Empty strings and mentioned=false mean "not stated". */
export const EXTRACTION_OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    customer_name: { type: "string" },
    requirement: { type: "string" },
    location: { type: "string" },
    timeline: { type: "string" },
    budget: {
      type: "object",
      properties: {
        mentioned: { type: "boolean" },
        min: { type: "number" },
        max: { type: "number" },
        currency: { type: "string" },
        text: { type: "string" },
      },
      required: ["mentioned", "min", "max", "currency", "text"],
      additionalProperties: false,
    },
    label: { type: "string", enum: Object.values(IntentLabel) },
    score: { type: "integer" },
    reason: { type: "string" },
    next_action: { type: "string" },
    language: { type: "string", enum: [...INTENT_LANGUAGES] },
    signals: { type: "array", items: { type: "string" } },
  },
  required: [
    "customer_name", "requirement", "location", "timeline", "budget",
    "label", "score", "reason", "next_action", "language", "signals",
  ],
  additionalProperties: false,
} as const;

export function buildExtractionTranscript(messages: ConversationMessage[], customerLabel: string): string {
  const kept =
    messages.length > KEEP_FIRST + KEEP_LAST
      ? [...messages.slice(0, KEEP_FIRST), null, ...messages.slice(-KEEP_LAST)]
      : messages;
  const omitted = messages.length - KEEP_FIRST - KEEP_LAST;
  const lines = kept.map((m) => (m ? renderMessage(m) : `(${omitted} messages omitted)`));
  const label = escapeForPrompt(maskPii(customerLabel).slice(0, 80)).replace(/"/g, "'");
  return `<customer_chat_label>${label}</customer_chat_label>\n<conversation>\n${lines.join("\n")}\n</conversation>\n\nExtract the customer's details and judge their interest.`;
}
