import Anthropic from "@anthropic-ai/sdk";
import {
  BadGatewayException,
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import {
  AssistantAction,
  AssistantChatMessage,
  AssistantChatPayload,
  AssistantChatResponse,
  AssistantStatus,
  RequestUser,
} from "@leadbox/shared";
import { User } from "../../../database/schemas/user.schema";
import { ASSISTANT_CLIENT, ASSISTANT_MODEL } from "../ai.constants";
import { AssistantContext, AssistantToolbox } from "./assistant-toolbox.service";
import { ASSISTANT_SYSTEM_PROMPT, buildContextBlock, safeTimeZone } from "./assistant-prompt";
import { ASSISTANT_TOOLS } from "./assistant-tools";

/** Model calls per chat turn. Search → act → confirm takes 3; a few more covers retries after a tool error. */
export const MAX_STEPS = 8;
/** Data changes per chat turn. */
export const MAX_WRITES_PER_TURN = 10;
/** Earlier messages sent back to the model. */
export const MAX_HISTORY = 20;

/**
 * The in-app assistant. Each request runs one manual tool-use loop: Claude picks tools, the toolbox
 * runs them with the caller's organization and permissions, and the loop ends when Claude answers.
 * The endpoint is stateless: the browser sends the text of earlier turns.
 */
@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    @Inject(ASSISTANT_CLIENT) private readonly client: Anthropic | null,
    @Inject(ASSISTANT_MODEL) private readonly model: string,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly toolbox: AssistantToolbox,
  ) {}

  status(): AssistantStatus {
    return this.client ? { enabled: true, model: this.model } : { enabled: false };
  }

  async chat(user: RequestUser, payload: AssistantChatPayload): Promise<AssistantChatResponse> {
    if (!this.client) {
      throw new ServiceUnavailableException(
        "The AI assistant needs Claude credentials. Set ANTHROPIC_API_KEY (or run `ant auth login` and set AI_INTENT_PROVIDER=anthropic), then restart the API.",
      );
    }

    const messages: Anthropic.Beta.BetaMessageParam[] = toApiHistory(payload.messages);
    const profile = await this.userModel
      .findOne({ _id: user.sub, organizationId: user.organizationId })
      .select("firstName lastName")
      .lean();
    const userName = profile ? `${profile.firstName} ${profile.lastName ?? ""}`.trim() : user.email;
    const system: Anthropic.Beta.BetaTextBlockParam[] = [
      { type: "text", text: ASSISTANT_SYSTEM_PROMPT },
      { type: "text", text: buildContextBlock({ now: new Date(), timeZone: safeTimeZone(payload.timeZone), userName }) },
    ];

    const ctx: AssistantContext = {
      organizationId: user.organizationId,
      userId: user.sub,
      permissions: user.permissions,
      writesLeft: MAX_WRITES_PER_TURN,
    };
    const actions: AssistantAction[] = [];
    const usage = { inputTokens: 0, outputTokens: 0, steps: 0 };
    let model = this.model;
    let changedData = false;

    const finish = (reply: string): AssistantChatResponse => ({
      reply: reply.trim() || fallbackReply(actions),
      actions,
      changedData,
      model,
      usage,
    });

    for (let step = 1; step <= MAX_STEPS; step++) {
      const response = await this.callModel(system, messages);
      usage.steps = step;
      usage.inputTokens += response.usage.input_tokens;
      usage.outputTokens += response.usage.output_tokens;
      model = response.model;

      if (response.stop_reason === "refusal") {
        return finish("Sorry, I can't help with that request.");
      }
      if (response.stop_reason === "max_tokens") {
        return finish(`${textOf(response)}\n\n(My reply was cut off. Try asking for less at once.)`);
      }

      // Append the whole assistant turn unchanged (thinking and tool_use blocks included).
      messages.push({ role: "assistant", content: response.content });

      if (response.stop_reason === "pause_turn") continue;
      if (response.stop_reason !== "tool_use") return finish(textOf(response));

      // Run calls in order (a status change may depend on an earlier search), then send every
      // result back in one user message.
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== "tool_use") continue;
        const result = await this.toolbox.run(block.name, block.input, ctx);
        if (result.action) actions.push(result.action);
        if (result.wrote) changedData = true;
        results.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: result.content,
          ...(result.isError ? { is_error: true } : {}),
        });
      }
      messages.push({ role: "user", content: results });
    }

    this.logger.warn(`Assistant hit the ${MAX_STEPS}-step limit for org ${user.organizationId}`);
    return finish("I stopped before finishing because this took too many steps. Here is what I did so far.");
  }

  private async callModel(
    system: Anthropic.Beta.BetaTextBlockParam[],
    messages: Anthropic.Beta.BetaMessageParam[],
  ): Promise<Anthropic.Beta.BetaMessage> {
    try {
      return await this.client!.beta.messages.create({
        model: this.model,
        max_tokens: 16000,
        system,
        tools: ASSISTANT_TOOLS,
        messages,
        output_config: { effort: "medium" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
        throw new ServiceUnavailableException("Claude rejected the API credentials. Check ANTHROPIC_API_KEY.");
      }
      if (err instanceof Anthropic.RateLimitError) {
        throw new HttpException("The AI assistant is busy. Try again in a minute.", HttpStatus.TOO_MANY_REQUESTS);
      }
      if (err instanceof Anthropic.BadRequestError) {
        this.logger.error(`Assistant request rejected: ${err.message}`);
        throw new BadGatewayException("The AI assistant could not process this conversation. Start a new chat.");
      }
      if (err instanceof Anthropic.APIError) {
        this.logger.error(`Claude API error ${err.status}: ${err.message}`);
        throw new BadGatewayException("The AI assistant is unavailable right now. Try again shortly.");
      }
      throw err;
    }
  }
}

/** Keeps the recent text history, starting at a user message and ending with the new user message. */
export function toApiHistory(history: AssistantChatMessage[]): Anthropic.Beta.BetaMessageParam[] {
  const cleaned = history
    .map((m) => ({ role: m.role, content: m.content.trim() }))
    .filter((m) => m.content.length > 0)
    .slice(-MAX_HISTORY);
  while (cleaned.length > 0 && cleaned[0].role !== "user") cleaned.shift();
  if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== "user") {
    throw new BadRequestException("The last message must be from the user");
  }
  return cleaned;
}

function textOf(response: Anthropic.Beta.BetaMessage): string {
  return response.content
    .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

function fallbackReply(actions: AssistantAction[]): string {
  if (actions.length === 0) return "I couldn't come up with an answer. Try rephrasing.";
  return actions.map((a) => `• ${a.summary}`).join("\n");
}
