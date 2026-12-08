import { Logger, Provider } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { INTENT_CLASSIFIER, IntentProviderSetting } from "./ai.constants";
import { ClaudeIntentClassifier, DEFAULT_INTENT_MODEL } from "./intent/claude-intent.classifier";
import { IntentClassifier } from "./intent/intent.types";
import { RulesIntentClassifier } from "./intent/rules-intent.classifier";

const logger = new Logger("IntentClassifier");

/** Picks the classifier once at startup from configuration. Null means scoring is off. */
export const intentClassifierProvider: Provider = {
  provide: INTENT_CLASSIFIER,
  inject: [ConfigService],
  useFactory: (config: ConfigService): IntentClassifier | null => {
    const setting = config.get<IntentProviderSetting>("AI_INTENT_PROVIDER", "auto");
    const hasKey = Boolean(config.get("ANTHROPIC_API_KEY") || config.get("ANTHROPIC_AUTH_TOKEN"));

    if (setting === "off") {
      logger.log("Lead intent scoring is off (AI_INTENT_PROVIDER=off)");
      return null;
    }
    if (setting === "anthropic" || (setting === "auto" && hasKey)) {
      const model = config.get<string>("AI_INTENT_MODEL", DEFAULT_INTENT_MODEL);
      logger.log(`Lead intent scoring with Claude (${model})`);
      return new ClaudeIntentClassifier({ model });
    }
    logger.log("Lead intent scoring with keyword rules (set ANTHROPIC_API_KEY to use Claude)");
    return new RulesIntentClassifier();
  },
};
