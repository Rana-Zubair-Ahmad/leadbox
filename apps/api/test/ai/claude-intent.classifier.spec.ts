import type Anthropic from "@anthropic-ai/sdk";
import { IntentLabel } from "@leadbox/shared";
import { ClaudeIntentClassifier } from "../../src/modules/ai/intent/claude-intent.classifier";
import { IntentClassificationError } from "../../src/modules/ai/intent/intent.types";
import { PROMPT_VERSION } from "../../src/modules/ai/intent/prompt";

function fakeClient(response: Record<string, unknown>) {
  const create = jest.fn().mockResolvedValue({
    model: "claude-opus-5-5",
    stop_reason: "end_turn",
    usage: { input_tokens: 600, output_tokens: 120 },
    ...response,
  });
  return { client: { beta: { messages: { create } } } as unknown as Anthropic, create };
}

const answer = (label: string, score: number) => ({
  content: [
    { type: "thinking", thinking: "" },
    {
      type: "text",
      text: JSON.stringify({
        label,
        score,
        reason: "Asked to visit tomorrow.",
        next_action: "Confirm the time.",
        language: "roman_urdu",
        signals: ["kal aa jaunga"],
      }),
    },
  ],
});

const conversation = [
  { role: "agent" as const, text: "Plot available hai, 1.8 crore." },
  { role: "customer" as const, text: "Kal aa jaunga, mera number 0300-1234567 hai" },
];

describe("ClaudeIntentClassifier", () => {
  it("sends a structured-output request with masked PII and parses the answer", async () => {
    const { client, create } = fakeClient(answer("hot", 91));
    const result = await new ClaudeIntentClassifier({ client }).classify(conversation);

    expect(result.prediction.label).toBe(IntentLabel.HOT);
    expect(result.prediction.score).toBe(91);
    expect(result.usage).toMatchObject({ inputTokens: 600, outputTokens: 120 });
    expect(result.promptVersion).toBe(PROMPT_VERSION);

    const request = create.mock.calls[0][0];
    expect(request.model).toBe("claude-opus-5-5");
    expect(request.output_config.format.type).toBe("json_schema");
    expect(request.output_config.effort).toBe("low");
    expect(request.fallbacks).toBe("default");
    const sent = request.messages[0].content as string;
    expect(sent).toContain("[PHONE]");
    expect(sent).not.toContain("0300-1234567");
  });

  it("throws a classification error on refusal or truncated output", async () => {
    const refused = fakeClient({ stop_reason: "refusal", content: [] });
    await expect(new ClaudeIntentClassifier({ client: refused.client }).classify(conversation)).rejects.toMatchObject({
      reason: "refusal",
    });

    const cut = fakeClient({ stop_reason: "max_tokens", content: [] });
    await expect(new ClaudeIntentClassifier({ client: cut.client }).classify(conversation)).rejects.toMatchObject({
      reason: "max_tokens",
    });
  });

  it("does not call the API when the customer has not said anything", async () => {
    const { client, create } = fakeClient(answer("cold", 20));
    await expect(
      new ClaudeIntentClassifier({ client }).classify([{ role: "agent", text: "Hello?" }]),
    ).rejects.toThrow(IntentClassificationError);
    expect(create).not.toHaveBeenCalled();
  });
});
