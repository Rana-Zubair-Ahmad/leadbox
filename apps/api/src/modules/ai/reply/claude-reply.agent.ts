import Anthropic from "@anthropic-ai/sdk";
import { DEFAULT_INTENT_MODEL } from "../intent/claude-intent.classifier";
import { IntentClassificationError } from "../intent/intent.types";
import { buildReplyPrompt, REPLY_OUTPUT_SCHEMA, REPLY_PROMPT_VERSION, REPLY_SYSTEM_PROMPT } from "./reply-prompt";
import { ReplyAgent, ReplyInput, ReplyResult } from "./reply.types";

/** WhatsApp's limit for a text message. */
const MAX_REPLY_CHARS = 4096;

/** Writes replies with Claude in one structured-output call. It has no tools, so a message can only ever produce text. */
export class ClaudeReplyAgent implements ReplyAgent {
  readonly name: string;
  private readonly client: Anthropic;

  constructor(private readonly options: { client?: Anthropic; model?: string } = {}) {
    this.client = options.client ?? new Anthropic();
    this.name = options.model ?? DEFAULT_INTENT_MODEL;
  }

  async reply(input: ReplyInput): Promise<ReplyResult> {
    const started = Date.now();
    const response = await this.client.beta.messages.create({
      model: this.name,
      // Thinking counts toward max_tokens; the reply itself is under 200 tokens.
      max_tokens: 4000,
      system: REPLY_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildReplyPrompt(input) }],
      output_config: { effort: "low", format: { type: "json_schema", schema: REPLY_OUTPUT_SCHEMA } },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });

    if (response.stop_reason === "refusal") {
      throw new IntentClassificationError("Model declined to answer this conversation", "refusal");
    }
    if (response.stop_reason === "max_tokens") {
      throw new IntentClassificationError("Model output was cut off", "max_tokens");
    }
    const text = response.content
      .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
      .map((block) => block.text)
      .join("");

    return {
      reply: parseReply(text),
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        latencyMs: Date.now() - started,
      },
      model: response.model,
      promptVersion: REPLY_PROMPT_VERSION,
    };
  }
}

function parseReply(raw: string): string | null {
  let data: { should_reply?: unknown; reply?: unknown };
  try {
    data = JSON.parse(raw);
  } catch {
    throw new IntentClassificationError("Model output is not valid JSON", "invalid_output");
  }
  if (data?.should_reply === false) return null;
  if (typeof data?.reply !== "string" || !data.reply.trim()) {
    throw new IntentClassificationError("Model returned an empty reply", "invalid_output");
  }
  return data.reply.trim().slice(0, MAX_REPLY_CHARS);
}
