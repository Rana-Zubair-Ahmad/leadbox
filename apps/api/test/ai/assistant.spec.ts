import type Anthropic from "@anthropic-ai/sdk";
import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";
import { ActivityType, LeadStatus, PermissionKey, RequestUser } from "@leadbox/shared";
import {
  buildContextBlock,
  safeTimeZone,
  utcOffset,
} from "../../src/modules/ai/assistant/assistant-prompt";
import { AssistantContext, AssistantToolbox, buildQueryClauses } from "../../src/modules/ai/assistant/assistant-toolbox.service";
import {
  ASSISTANT_TOOLS,
  parseFollowUpInput,
  parseSearchInput,
  parseUpdateStatusInput,
  ToolInputError,
} from "../../src/modules/ai/assistant/assistant-tools";
import { AssistantService, MAX_STEPS, toApiHistory } from "../../src/modules/ai/assistant/assistant.service";

const ORG = "64b000000000000000000001";
const USER = "64b000000000000000000002";
const LEAD = "64b000000000000000000003";
const PIPELINE = "64b000000000000000000004";
const STAGE_NEW = "64b000000000000000000005";
const STAGE_CONTACTED = "64b000000000000000000006";
const ALL: PermissionKey[] = ["leads:read", "leads:write", "tasks:write"];
const NOW = new Date("2026-12-16T10:00:00Z");

interface QueryChain {
  select: jest.Mock;
  sort: jest.Mock;
  limit: jest.Mock;
  lean: jest.Mock;
}

/** A chainable mongoose query that resolves to `value`. */
function chain<T>(value: T): QueryChain {
  const q: QueryChain = {
    select: jest.fn(() => q),
    sort: jest.fn(() => q),
    limit: jest.fn(() => q),
    lean: jest.fn().mockResolvedValue(value),
  };
  return q;
}

function ctx(permissions: PermissionKey[] = ALL, writesLeft = 10): AssistantContext {
  return { organizationId: ORG, userId: USER, permissions, writesLeft };
}

describe("assistant tool definitions", () => {
  it("are strict, closed schemas whose required fields exist", () => {
    expect(ASSISTANT_TOOLS.map((t) => t.name)).toEqual(["search_leads", "update_lead_status", "create_follow_up_task"]);
    for (const tool of ASSISTANT_TOOLS) {
      const schema = tool.input_schema as unknown as { additionalProperties: boolean; properties: object; required: string[] };
      expect(tool.strict).toBe(true);
      expect(schema.additionalProperties).toBe(false);
      for (const field of schema.required) expect(Object.keys(schema.properties)).toContain(field);
      expect(tool.description!.length).toBeGreaterThan(60);
    }
  });
});

describe("tool input parsers", () => {
  it("search: defaults and bounds", () => {
    expect(parseSearchInput({})).toEqual({ assignedToMe: false, limit: 10, query: undefined, status: undefined, intent: undefined });
    expect(parseSearchInput({ query: "  Bilal ", intent: "hot", assignedToMe: true, limit: 5 })).toMatchObject({
      query: "Bilal",
      intent: "hot",
      assignedToMe: true,
      limit: 5,
    });
    expect(() => parseSearchInput({ limit: 50 })).toThrow(ToolInputError);
    expect(() => parseSearchInput({ status: "pending" })).toThrow(/status must be one of/);
    expect(() => parseSearchInput("Bilal")).toThrow(ToolInputError);
  });

  it("update: needs a real id and a known status", () => {
    expect(parseUpdateStatusInput({ leadId: LEAD, status: "contacted", reason: "called" })).toEqual({
      leadId: LEAD,
      status: LeadStatus.CONTACTED,
      reason: "called",
    });
    expect(() => parseUpdateStatusInput({ leadId: "Bilal", status: "contacted" })).toThrow(/search_leads/);
    expect(() => parseUpdateStatusInput({ leadId: LEAD })).toThrow(/status is required/);
    expect(() => parseUpdateStatusInput({ leadId: LEAD, status: "closed" })).toThrow(ToolInputError);
  });

  it("follow-up: due time must carry an offset and be in a sane range", () => {
    const parsed = parseFollowUpInput(
      { leadId: LEAD, title: "Call Bilal", dueAt: "2026-12-17T11:00:00+05:00", priority: "high" },
      NOW,
    );
    expect(parsed.dueAt.toISOString()).toBe("2026-12-17T06:00:00.000Z");
    expect(parsed.priority).toBe("high");

    const base = { leadId: LEAD, title: "Call Bilal" };
    expect(() => parseFollowUpInput({ ...base, dueAt: "2026-12-17T11:00:00" }, NOW)).toThrow(/UTC offset/);
    expect(() => parseFollowUpInput({ ...base, dueAt: "tomorrow" }, NOW)).toThrow(/UTC offset/);
    expect(() => parseFollowUpInput({ ...base, dueAt: "2026-12-01T11:00:00Z" }, NOW)).toThrow(/past/);
    expect(() => parseFollowUpInput({ ...base, dueAt: "2028-01-01T11:00:00Z" }, NOW)).toThrow(/year/);
    expect(() => parseFollowUpInput({ leadId: LEAD, title: " ", dueAt: "2026-12-17T11:00:00Z" }, NOW)).toThrow(/title/);
  });
});

describe("buildQueryClauses", () => {
  it("needs every word to match some field, and matches phone digits across spaces", () => {
    const clauses = buildQueryClauses("bilal 3331112222");
    expect(clauses).toHaveLength(2);
    const phoneClause = (clauses[1].$or as Array<Record<string, { $regex: string }>>).find(
      (c) => c.phone && !("$options" in c.phone),
    );
    expect(new RegExp(phoneClause!.phone.$regex).test("+92 333 1112222")).toBe(true);
  });

  it("escapes regex characters in user text", () => {
    const [clause] = buildQueryClauses("a.b*(");
    const first = (clause.$or as Array<Record<string, { $regex: string }>>)[0].firstName.$regex;
    expect(first).toBe("a\\.b\\*\\(");
  });
});

describe("assistant prompt context", () => {
  it("resolves the user's offset and falls back to UTC", () => {
    expect(utcOffset(NOW, "Asia/Karachi")).toBe("+05:00");
    expect(utcOffset(NOW, "UTC")).toBe("+00:00");
    expect(safeTimeZone("Not/AZone")).toBe("UTC");
    expect(safeTimeZone(undefined)).toBe("UTC");
    const block = buildContextBlock({ now: NOW, timeZone: "Asia/Karachi", userName: "Sara Khan" });
    expect(block).toContain("Wednesday");
    expect(block).toContain("15:00");
    expect(block).toContain("UTC+05:00");
    expect(block).toContain("Sara Khan");
  });
});

describe("toApiHistory", () => {
  it("starts at a user message, ends with the new user message, keeps the last 20", () => {
    const history = toApiHistory([
      { role: "assistant", content: "Hi! How can I help?" },
      { role: "user", content: "show hot leads" },
    ]);
    expect(history).toEqual([{ role: "user", content: "show hot leads" }]);

    const long = Array.from({ length: 30 }, (_, i) => ({
      role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
      content: `m${i}`,
    })).concat([{ role: "user", content: "last" }]);
    const trimmed = toApiHistory(long);
    expect(trimmed.length).toBeLessThanOrEqual(20);
    expect(trimmed[0].role).toBe("user");
    expect(trimmed[trimmed.length - 1].content).toBe("last");

    expect(() => toApiHistory([{ role: "user", content: "hi" }, { role: "assistant", content: "yo" }])).toThrow(
      BadRequestException,
    );
    expect(() => toApiHistory([{ role: "user", content: "   " }])).toThrow(BadRequestException);
  });
});

function makeToolbox() {
  const lead = {
    _id: LEAD,
    firstName: "Bilal",
    lastName: "Ahmed",
    status: LeadStatus.NEW,
    pipelineId: PIPELINE,
    stageId: STAGE_NEW,
    nextFollowUpAt: undefined as Date | undefined,
    save: jest.fn(),
  };
  const leadModel = {
    find: jest.fn(),
    findOne: jest.fn().mockResolvedValue(lead),
    countDocuments: jest.fn(),
    updateOne: jest.fn(),
  };
  const stageModel = { find: jest.fn(), findOne: jest.fn() };
  const userModel = { find: jest.fn() };
  const tasks = {
    create: jest.fn().mockResolvedValue({ id: "task-1", title: "Call Bilal", dueAt: "2026-12-17T06:00:00.000Z" }),
  };
  const leadActivity = { record: jest.fn() };
  const toolbox = new AssistantToolbox(
    leadModel as never,
    stageModel as never,
    userModel as never,
    tasks as never,
    leadActivity as never,
  );
  return { toolbox, lead, leadModel, stageModel, userModel, tasks, leadActivity };
}

describe("AssistantToolbox", () => {
  it("searches inside the caller's organization and returns compact JSON", async () => {
    const { toolbox, leadModel, stageModel, userModel } = makeToolbox();
    leadModel.find.mockReturnValue(
      chain([
        {
          _id: LEAD,
          firstName: "Bilal",
          lastName: "Ahmed",
          phone: "+92 333 1112222",
          status: "new",
          stageId: STAGE_NEW,
          assignedTo: USER,
          value: 14500000,
          currency: "PKR",
          intent: { label: "hot", score: 82, reason: "Asked for a site visit" },
        },
      ]),
    );
    leadModel.countDocuments.mockResolvedValue(1);
    stageModel.find.mockReturnValue(chain([{ _id: STAGE_NEW, name: "New" }]));
    userModel.find.mockReturnValue(chain([{ _id: USER, firstName: "Sara", lastName: "Khan" }]));

    const result = await toolbox.run("search_leads", { query: "bilal", intent: "hot", assignedToMe: true }, ctx());

    expect(result.isError).toBe(false);
    expect(result.wrote).toBe(false);
    const filter = leadModel.find.mock.calls[0][0];
    expect(filter).toMatchObject({ organizationId: ORG, deletedAt: null, "intent.label": "hot", assignedTo: USER });
    expect(JSON.parse(result.content)).toEqual({
      total: 1,
      showing: 1,
      leads: [
        expect.objectContaining({
          id: LEAD,
          name: "Bilal Ahmed",
          stage: "New",
          intent: "hot (82)",
          value: "14500000 PKR",
          assignedTo: "Sara Khan",
        }),
      ],
    });
  });

  it("changes status, moves the card to the matching stage and records who did it", async () => {
    const { toolbox, lead, stageModel, leadActivity } = makeToolbox();
    stageModel.findOne.mockReturnValue(chain({ _id: STAGE_CONTACTED, name: "Contacted" }));
    const c = ctx();

    const result = await toolbox.run("update_lead_status", { leadId: LEAD, status: "contacted", reason: "called him" }, c);

    expect(result).toMatchObject({ isError: false, wrote: true });
    expect(result.action).toEqual({
      tool: "update_lead_status",
      ok: true,
      summary: "Bilal Ahmed: new → contacted",
      leadId: LEAD,
    });
    expect(lead.status).toBe("contacted");
    expect(lead.stageId).toBe(STAGE_CONTACTED);
    expect(lead.save).toHaveBeenCalled();
    expect(c.writesLeft).toBe(9);
    expect(stageModel.findOne.mock.calls[0][0]).toMatchObject({ organizationId: ORG, pipelineId: PIPELINE });
    expect(leadActivity.record).toHaveBeenCalledWith({
      organizationId: ORG,
      type: ActivityType.LEAD_STATUS_CHANGED,
      actorId: USER,
      leadId: LEAD,
      metadata: expect.objectContaining({ fromStatus: "new", toStatus: "contacted", via: "assistant", reason: "called him" }),
    });
  });

  it("does not write when the status is already set", async () => {
    const { toolbox, lead, leadActivity } = makeToolbox();
    const result = await toolbox.run("update_lead_status", { leadId: LEAD, status: "new" }, ctx());
    expect(result.wrote).toBe(false);
    expect(result.action?.summary).toBe("Bilal Ahmed is already new");
    expect(lead.save).not.toHaveBeenCalled();
    expect(leadActivity.record).not.toHaveBeenCalled();
  });

  it("only finds leads in the caller's organization", async () => {
    const { toolbox, leadModel } = makeToolbox();
    leadModel.findOne.mockResolvedValue(null);
    const result = await toolbox.run("update_lead_status", { leadId: LEAD, status: "won" }, ctx());
    expect(result.isError).toBe(true);
    expect(leadModel.findOne).toHaveBeenCalledWith({ _id: LEAD, organizationId: ORG, deletedAt: null });
  });

  it("creates a follow-up task for the signed-in user and sets the lead's next follow-up", async () => {
    const { toolbox, tasks, leadModel } = makeToolbox();
    const dueAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

    const result = await toolbox.run(
      "create_follow_up_task",
      { leadId: LEAD, title: "Call Bilal", dueAt, notes: "About the corner plot" },
      ctx(),
    );

    expect(result).toMatchObject({ isError: false, wrote: true });
    expect(result.action).toMatchObject({ tool: "create_follow_up_task", ok: true, taskId: "task-1" });
    expect(tasks.create).toHaveBeenCalledWith(
      ORG,
      expect.objectContaining({ title: "Call Bilal", leadId: LEAD, assignedTo: USER, description: "About the corner plot" }),
      USER,
    );
    expect(leadModel.updateOne).toHaveBeenCalledWith(
      { _id: LEAD, organizationId: ORG },
      { nextFollowUpAt: new Date(dueAt) },
    );
  });

  it("refuses tools the user's role can't use, without touching the database", async () => {
    const { toolbox, leadModel, tasks } = makeToolbox();
    const readOnly = ctx(["leads:read"]);

    const update = await toolbox.run("update_lead_status", { leadId: LEAD, status: "won" }, readOnly);
    const task = await toolbox.run("create_follow_up_task", { leadId: LEAD, title: "x", dueAt: "2027-01-01T10:00:00Z" }, readOnly);

    expect(update).toMatchObject({ isError: true, wrote: false, action: { ok: false, summary: "Not allowed: needs leads:write" } });
    expect(task.action?.summary).toBe("Not allowed: needs tasks:write");
    expect(leadModel.findOne).not.toHaveBeenCalled();
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it("stops writing once the per-message limit is used up", async () => {
    const { toolbox, lead } = makeToolbox();
    const result = await toolbox.run("update_lead_status", { leadId: LEAD, status: "won" }, ctx(ALL, 0));
    expect(result.isError).toBe(true);
    expect(lead.save).not.toHaveBeenCalled();
  });

  it("returns errors for unknown tools and bad input instead of throwing", async () => {
    const { toolbox } = makeToolbox();
    expect((await toolbox.run("delete_lead", {}, ctx())).isError).toBe(true);
    const bad = await toolbox.run("update_lead_status", { leadId: "Bilal", status: "won" }, ctx());
    expect(bad.isError).toBe(true);
    expect(JSON.parse(bad.content).error).toMatch(/search_leads/);
  });

  it("turns database failures into a tool error and an action the UI can show", async () => {
    const { toolbox, leadModel } = makeToolbox();
    leadModel.findOne.mockRejectedValue(new Error("connection lost"));
    const result = await toolbox.run("update_lead_status", { leadId: LEAD, status: "won" }, ctx());
    expect(result).toMatchObject({ isError: true, action: { ok: false, summary: "Failed: server error" } });
  });
});

const USER_CTX: RequestUser = {
  sub: USER,
  email: "sara@example.com",
  organizationId: ORG,
  roleId: "r",
  roleSlug: "agent",
  roleName: "Agent",
  permissions: ALL,
};

function message(
  content: Array<Record<string, unknown>>,
  stop_reason: string,
): Anthropic.Beta.BetaMessage {
  return {
    id: "msg",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content,
    stop_reason,
    usage: { input_tokens: 100, output_tokens: 20 },
  } as unknown as Anthropic.Beta.BetaMessage;
}

function makeService(responses: Anthropic.Beta.BetaMessage[]) {
  const sent: Anthropic.Beta.BetaMessageParam[][] = [];
  const create = jest.fn(async (params: { messages: Anthropic.Beta.BetaMessageParam[] }) => {
    sent.push(JSON.parse(JSON.stringify(params.messages)));
    const next = responses.shift();
    if (!next) throw new Error("no more responses");
    return next;
  });
  const client = { beta: { messages: { create } } } as unknown as Anthropic;
  const userModel = { findOne: jest.fn(() => chain({ firstName: "Sara", lastName: "Khan" })) };
  const toolbox = { run: jest.fn() };
  const service = new AssistantService(client, "claude-opus-5-5", userModel as never, toolbox as never);
  return { service, create, sent, toolbox };
}

describe("AssistantService", () => {
  it("runs the tool loop: search, update, then answer", async () => {
    const thinking = { type: "thinking", thinking: "", signature: "sig" };
    const { service, create, sent, toolbox } = makeService([
      message([thinking, { type: "tool_use", id: "t1", name: "search_leads", input: { query: "Bilal" } }], "tool_use"),
      message([{ type: "tool_use", id: "t2", name: "update_lead_status", input: { leadId: LEAD, status: "contacted" } }], "tool_use"),
      message([{ type: "text", text: "Done: **Bilal Ahmed** is now contacted." }], "end_turn"),
    ]);
    toolbox.run
      .mockResolvedValueOnce({ content: '{"total":1}', isError: false, wrote: false })
      .mockResolvedValueOnce({
        content: '{"ok":true}',
        isError: false,
        wrote: true,
        action: { tool: "update_lead_status", ok: true, summary: "Bilal Ahmed: new → contacted", leadId: LEAD },
      });

    const res = await service.chat(USER_CTX, {
      messages: [{ role: "user", content: "Mark Bilal as contacted" }],
      timeZone: "Asia/Karachi",
    });

    expect(res).toEqual({
      reply: "Done: **Bilal Ahmed** is now contacted.",
      actions: [{ tool: "update_lead_status", ok: true, summary: "Bilal Ahmed: new → contacted", leadId: LEAD }],
      changedData: true,
      model: "claude-opus-5-5",
      usage: { inputTokens: 300, outputTokens: 60, steps: 3 },
    });

    // Request shape: tools, effort, fallbacks, and the per-request context block.
    const params = create.mock.calls[0][0] as unknown as Record<string, unknown>;
    expect(params).toMatchObject({
      model: "claude-opus-5-5",
      output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    expect((params.tools as unknown[]).length).toBe(3);
    expect(JSON.stringify(params.system)).toContain("UTC+05:00");
    expect(JSON.stringify(params.system)).toContain("Sara Khan");

    // The history only grows: the assistant turn is replayed whole (thinking included),
    // followed by a user turn with the matching tool_result.
    expect(sent[1]).toEqual([
      { role: "user", content: "Mark Bilal as contacted" },
      { role: "assistant", content: [thinking, { type: "tool_use", id: "t1", name: "search_leads", input: { query: "Bilal" } }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: '{"total":1}' }] },
    ]);
    expect(sent[2].slice(0, 3)).toEqual(sent[1]);
    expect(toolbox.run).toHaveBeenCalledWith("update_lead_status", { leadId: LEAD, status: "contacted" }, expect.objectContaining({ organizationId: ORG, userId: USER }));
  });

  it("sends every result of a parallel tool call back in one message and marks errors", async () => {
    const { service, sent, toolbox } = makeService([
      message(
        [
          { type: "tool_use", id: "a", name: "search_leads", input: { query: "Bilal" } },
          { type: "tool_use", id: "b", name: "search_leads", input: { query: "Hina" } },
        ],
        "tool_use",
      ),
      message([{ type: "text", text: "Found Bilal, not Hina." }], "end_turn"),
    ]);
    toolbox.run
      .mockResolvedValueOnce({ content: '{"total":1}', isError: false, wrote: false })
      .mockResolvedValueOnce({ content: '{"error":"x"}', isError: true, wrote: false });

    const res = await service.chat(USER_CTX, { messages: [{ role: "user", content: "find Bilal and Hina" }] });

    expect(res.changedData).toBe(false);
    expect(sent[1][2]).toEqual({
      role: "user",
      content: [
        { type: "tool_result", tool_use_id: "a", content: '{"total":1}' },
        { type: "tool_result", tool_use_id: "b", content: '{"error":"x"}', is_error: true },
      ],
    });
  });

  it("answers politely on a refusal", async () => {
    const { service } = makeService([message([], "refusal")]);
    const res = await service.chat(USER_CTX, { messages: [{ role: "user", content: "..." }] });
    expect(res.reply).toMatch(/can't help/);
  });

  it(`stops after ${MAX_STEPS} model calls and reports what it did`, async () => {
    const loop = Array.from({ length: MAX_STEPS }, (_, i) =>
      message([{ type: "tool_use", id: `t${i}`, name: "search_leads", input: {} }], "tool_use"),
    );
    const { service, create, toolbox } = makeService(loop);
    toolbox.run.mockResolvedValue({ content: "{}", isError: false, wrote: false });
    const res = await service.chat(USER_CTX, { messages: [{ role: "user", content: "loop" }] });
    expect(create).toHaveBeenCalledTimes(MAX_STEPS);
    expect(res.reply).toMatch(/too many steps/);
  });

  it("returns 503 with setup help when Claude isn't configured", async () => {
    const service = new AssistantService(null, "claude-opus-5-5", {} as never, {} as never);
    expect(service.status()).toEqual({ enabled: false });
    await expect(service.chat(USER_CTX, { messages: [{ role: "user", content: "hi" }] })).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
