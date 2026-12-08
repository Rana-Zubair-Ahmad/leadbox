import Anthropic from "@anthropic-ai/sdk";
import {
  ClassificationResult,
  ConversationMessage,
  IntentClassificationError,
  IntentClassifier,
} from "./intent.types";
import { parsePrediction } from "./parse-prediction";
import { buildTranscript, INTENT_OUTPUT_SCHEMA, PROMPT_VERSION, SYSTEM_PROMPT } from "./prompt";

export const DEFAULT_INTENT_MODEL = "claude-opus-5-5";

export interface ClaudeIntentClassifierOptions {
  /** Injected for tests; defaults to a client that reads ANTHROPIC_API_KEY or an `ant auth login` profile. */
  client?: Anthropic;
  model?: string;
  /** Classification is a simple task — low effort keeps it fast and cheap. Raise only if the eval shows a gain. */
  effort?: "low" | "medium" | "high";
}

/** Judges lead intent with Claude, using structured outputs for a guaranteed JSON shape. */
export class ClaudeIntentClassifier implements IntentClassifier {
  readonly name: string;
  private readonly client: Anthropic;
  private readonly model: string;
  private readonly effort: "low" | "medium" | "high";

  constructor(options: ClaudeIntentClassifierOptions = {}) {
    this.client = options.client ?? new Anthropic();
    this.model = options.model ?? DEFAULT_INTENT_MODEL;
    this.effort = options.effort ?? "low";
    this.name = this.model;
  }

  async classify(messages: ConversationMessage[]): Promise<ClassificationResult> {
    if (!messages.some((m) => m.role === "customer" && m.text.trim())) {
      throw new IntentClassificationError("No customer messages to judge", "empty_conversation");
    }

    const started = Date.now();
    const response = await this.client.beta.messages.create({
      model: this.model,
      // Thinking counts toward max_tokens, so leave headroom above the ~150-token answer.
      max_tokens: 4000,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildTranscript(messages) }],
      output_config: {
        effort: this.effort,
        format: { type: "json_schema", schema: INTENT_OUTPUT_SCHEMA },
      },
      // If a safety classifier declines, Anthropic retries on its recommended fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    const latencyMs = Date.now() - started;

    if (response.stop_reason === "refusal") {
      throw new IntentClassificationError("Model declined to classify this conversation", "refusal");
    }
    if (response.stop_reason === "max_tokens") {
      throw new IntentClassificationError("Model output was cut off", "max_tokens");
    }

    const text = response.content
      .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
      .map((block) => block.text)
      .join("");

    return {
      prediction: parsePrediction(text),
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        latencyMs,
      },
      model: response.model,
      promptVersion: PROMPT_VERSION,
    };
  }
}
