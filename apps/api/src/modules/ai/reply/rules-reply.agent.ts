import { IntentLabel } from "@leadbox/shared";
import { KnownLeadDetails } from "../extract/extraction.types";
import { RULES_VERSION, RulesIntentClassifier } from "../intent/rules-intent.classifier";
import { ReplyAgent, ReplyInput, ReplyResult } from "./reply.types";

const QUESTIONS: Array<{ key: keyof KnownLeadDetails; text: string }> = [
  { key: "requirement", text: "Could you tell us a little more about what you are looking for?" },
  { key: "location", text: "Which area or location do you prefer?" },
  { key: "budget", text: "Do you have a budget in mind?" },
  { key: "timeline", text: "When would you like to go ahead?" },
];
const CLOSING = "Thank you! A team member will get back to you shortly.";

/**
 * Baseline without an API key: asks for the next missing detail, each question once, then
 * closes once and stays quiet. It does not understand questions, so it never tries to answer them.
 */
export class RulesReplyAgent implements ReplyAgent {
  readonly name = RULES_VERSION;
  private readonly classifier = new RulesIntentClassifier();

  async reply({ businessName, messages, known }: ReplyInput): Promise<ReplyResult> {
    const { prediction, usage, model, promptVersion } = await this.classifier.classify(messages);
    const sent = messages.filter((m) => m.role === "agent").map((m) => m.text);
    const alreadySent = (text: string) => sent.some((s) => s.includes(text));

    let reply: string | null = null;
    if (prediction.label !== IntentLabel.NOT_INTERESTED && !alreadySent(CLOSING)) {
      const question = QUESTIONS.find(({ key, text }) => !known[key] && !alreadySent(text));
      reply = question?.text ?? CLOSING;
      if (sent.length === 0) reply = `Thanks for contacting ${businessName}! ${reply}`;
    }
    return { reply, usage, model, promptVersion };
  }
}
