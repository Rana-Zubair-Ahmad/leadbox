import Anthropic from "@anthropic-ai/sdk";
import { DEFAULT_INTENT_MODEL } from "../intent/claude-intent.classifier";
import { IntentClassificationError } from "../intent/intent.types";
import {
  buildExtractionTranscript,
  EXTRACTION_OUTPUT_SCHEMA,
  EXTRACTION_PROMPT_VERSION,
  EXTRACTION_SYSTEM_PROMPT,
} from "./extraction-prompt";
import { ExtractionInput, ExtractionRunResult, LeadExtractor } from "./extraction.types";
import { parseExtraction } from "./parse-extraction";

export interface ClaudeLeadExtractorOptions {
  /** Injected for tests; defaults to a client that reads ANTHROPIC_API_KEY or an `ant auth login` profile. */
  client?: Anthropic;
  model?: string;
  effort?: "low" | "medium" | "high";
}

/** Extracts name, budget, requirement and intent from a chat in one structured-output call. */
export class ClaudeLeadExtractor implements LeadExtractor {
  readonly name: string;
  private readonly client: Anthropic;
  private readonly model: string;
  private readonly effort: "low" | "medium" | "high";

  constructor(options: ClaudeLeadExtractorOptions = {}) {
    this.client = options.client ?? new Anthropic();
    this.model = options.model ?? DEFAULT_INTENT_MODEL;
    this.effort = options.effort ?? "low";
    this.name = this.model;
  }

  async extract({ messages, customerLabel }: ExtractionInput): Promise<ExtractionRunResult> {
    if (!messages.some((m) => m.role === "customer" && m.text.trim())) {
      throw new IntentClassificationError("No customer messages in this chat", "empty_conversation");
    }

    const started = Date.now();
    const response = await this.client.beta.messages.create({
      model: this.model,
      // Thinking counts toward max_tokens; the answer itself is ~300 tokens.
      max_tokens: 4000,
      system: EXTRACTION_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildExtractionTranscript(messages, customerLabel) }],
      output_config: {
        effort: this.effort,
        format: { type: "json_schema", schema: EXTRACTION_OUTPUT_SCHEMA },
      },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    const latencyMs = Date.now() - started;

    if (response.stop_reason === "refusal") {
      throw new IntentClassificationError("Model declined to read this conversation", "refusal");
    }
    if (response.stop_reason === "max_tokens") {
      throw new IntentClassificationError("Model output was cut off", "max_tokens");
    }

    const text = response.content
      .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
      .map((block) => block.text)
      .join("");

    return {
      ...parseExtraction(text),
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        latencyMs,
      },
      model: response.model,
      promptVersion: EXTRACTION_PROMPT_VERSION,
    };
  }
}
