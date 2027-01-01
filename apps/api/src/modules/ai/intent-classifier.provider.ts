import Anthropic from "@anthropic-ai/sdk";
import { Logger, Provider } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  ASSISTANT_CLIENT,
  ASSISTANT_MODEL,
  INTENT_CLASSIFIER,
  IntentProviderSetting,
  LEAD_EXTRACTOR,
  REPLY_AGENT,
} from "./ai.constants";
import { ClaudeLeadExtractor } from "./extract/claude-lead.extractor";
import { LeadExtractor } from "./extract/extraction.types";
import { RulesLeadExtractor } from "./extract/rules-lead.extractor";
import { ClaudeIntentClassifier, DEFAULT_INTENT_MODEL } from "./intent/claude-intent.classifier";
import { IntentClassifier } from "./intent/intent.types";
import { ClaudeReplyAgent } from "./reply/claude-reply.agent";
import { ReplyAgent } from "./reply/reply.types";
import { RulesReplyAgent } from "./reply/rules-reply.agent";
import { RulesIntentClassifier } from "./intent/rules-intent.classifier";

const logger = new Logger("AiProvider");

/** Which engine AI_INTENT_PROVIDER resolves to: Claude, keyword rules, or off. */
export function resolveAiEngine(config: ConfigService): { engine: "anthropic" | "rules" | "off"; model: string } {
  const setting = config.get<IntentProviderSetting>("AI_INTENT_PROVIDER", "auto");
  const hasKey = Boolean(config.get("ANTHROPIC_API_KEY") || config.get("ANTHROPIC_AUTH_TOKEN"));
  const model = config.get<string>("AI_INTENT_MODEL", DEFAULT_INTENT_MODEL);
  if (setting === "off") return { engine: "off", model };
  if (setting === "anthropic" || (setting === "auto" && hasKey)) return { engine: "anthropic", model };
  return { engine: "rules", model };
}

/** Picks the intent classifier once at startup from configuration. Null means scoring is off. */
export const intentClassifierProvider: Provider = {
  provide: INTENT_CLASSIFIER,
  inject: [ConfigService],
  useFactory: (config: ConfigService): IntentClassifier | null => {
    const { engine, model } = resolveAiEngine(config);
    if (engine === "off") {
      logger.log("Lead intent scoring is off (AI_INTENT_PROVIDER=off)");
      return null;
    }
    if (engine === "anthropic") {
      logger.log(`Lead intent scoring with Claude (${model})`);
      return new ClaudeIntentClassifier({ model });
    }
    logger.log("Lead intent scoring with keyword rules (set ANTHROPIC_API_KEY to use Claude)");
    return new RulesIntentClassifier();
  },
};

/** Picks the chat extractor the same way. Null means the extractor is off. */
export const leadExtractorProvider: Provider = {
  provide: LEAD_EXTRACTOR,
  inject: [ConfigService],
  useFactory: (config: ConfigService): LeadExtractor | null => {
    const { engine, model } = resolveAiEngine(config);
    if (engine === "off") return null;
    return engine === "anthropic" ? new ClaudeLeadExtractor({ model }) : new RulesLeadExtractor();
  },
};

/** Picks who writes automatic WhatsApp replies the same way. Null means no automatic replies. */
export const replyAgentProvider: Provider = {
  provide: REPLY_AGENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService): ReplyAgent | null => {
    const { engine, model } = resolveAiEngine(config);
    if (engine === "off") return null;
    return engine === "anthropic" ? new ClaudeReplyAgent({ model }) : new RulesReplyAgent();
  },
};

/** The assistant has no rules fallback: it gets a Claude client only when the engine is Claude. */
export const assistantClientProvider: Provider = {
  provide: ASSISTANT_CLIENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService): Anthropic | null => {
    if (resolveAiEngine(config).engine !== "anthropic") {
      logger.log("AI assistant is off (needs ANTHROPIC_API_KEY or AI_INTENT_PROVIDER=anthropic)");
      return null;
    }
    try {
      return new Anthropic();
    } catch (err) {
      logger.warn(`AI assistant is off: ${(err as Error).message}`);
      return null;
    }
  },
};

/** AI_ASSISTANT_MODEL, else the model the other AI features use. */
export const assistantModelProvider: Provider = {
  provide: ASSISTANT_MODEL,
  inject: [ConfigService],
  useFactory: (config: ConfigService): string =>
    config.get<string>("AI_ASSISTANT_MODEL") || resolveAiEngine(config).model,
};
