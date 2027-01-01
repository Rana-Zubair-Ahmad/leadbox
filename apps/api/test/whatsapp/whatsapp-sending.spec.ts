import { ConfigService } from "@nestjs/config";
import { Logger } from "@nestjs/common";
import { MessageDirection, MessageStatus } from "@leadbox/shared";
import { validateEnv } from "../../src/config/env.validation";
import { WhatsAppApiClient } from "../../src/modules/whatsapp/services/whatsapp-api.client";
import { RetryableSendError, WhatsAppReplyService } from "../../src/modules/whatsapp/services/whatsapp-reply.service";
import { WhatsAppService } from "../../src/modules/whatsapp/whatsapp.service";

const HOUR = 60 * 60 * 1000;
const TOKEN = "EAAG-secret-token";

describe("validateEnv", () => {
  const full = {
    WHATSAPP_PHONE_NUMBER_ID: "111",
    WHATSAPP_BUSINESS_ACCOUNT_ID: "222",
    WHATSAPP_ACCESS_TOKEN: TOKEN,
    WHATSAPP_VERIFY_TOKEN: "verify",
    WHATSAPP_APP_SECRET: "secret",
    WHATSAPP_API_VERSION: "v26.0",
  };

  it("accepts a full set, and an empty one outside production", () => {
    expect(validateEnv({ ...full, NODE_ENV: "production" })).toMatchObject(full);
    expect(() => validateEnv({ NODE_ENV: "development" })).not.toThrow();
  });

  it("requires everything in production and when only part is set", () => {
    expect(() => validateEnv({ NODE_ENV: "production" })).toThrow(/WHATSAPP_ACCESS_TOKEN is required/);
    expect(() => validateEnv({ WHATSAPP_ACCESS_TOKEN: TOKEN })).toThrow(/WHATSAPP_APP_SECRET is required/);
  });

  it("names the variable but never its value", () => {
    const run = () => validateEnv({ ...full, WHATSAPP_PHONE_NUMBER_ID: TOKEN });
    expect(run).toThrow(/WHATSAPP_PHONE_NUMBER_ID/);
    expect(run).not.toThrow(new RegExp(TOKEN));
  });

  it("refuses dev mode in production", () => {
    expect(() => validateEnv({ ...full, NODE_ENV: "production", WHATSAPP_DEV_MODE: "true" })).toThrow(/DEV_MODE/);
  });
});

describe("WhatsAppApiClient", () => {
  const fetchMock = jest.fn();
  const realFetch = global.fetch;
  const config = { get: (key: string, fallback?: string) => (key === "WHATSAPP_API_VERSION" ? "v26.0" : fallback) };
  const client = new WhatsAppApiClient(config as unknown as ConfigService);
  const target = { accessToken: TOKEN, phoneNumberId: "111", to: "+923001234567" };
  const answer = (status: number, body: unknown) =>
    fetchMock.mockResolvedValue({ ok: status < 400, status, json: async () => body });
  let logged: jest.SpyInstance;

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
    logged = jest.spyOn(Logger.prototype, "error").mockImplementation();
  });
  afterEach(() => {
    global.fetch = realFetch;
    logged.mockRestore();
  });

  it("posts text to the Graph API with the Bearer token", async () => {
    answer(200, { messages: [{ id: "wamid.out" }] });
    expect(await client.sendTextMessage({ ...target, body: "Hello" })).toEqual({ status: "sent", externalId: "wamid.out" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://graph.facebook.com/v26.0/111/messages");
    expect(init.headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(JSON.parse(init.body)).toMatchObject({ to: "923001234567", type: "text", text: { body: "Hello" } });
  });

  it("sends positional and named template variables", async () => {
    answer(200, { messages: [{ id: "wamid.out" }] });
    const send = (name: string) =>
      client.sendTemplateMessage({ ...target, name: "hello", language: "en", parameters: [{ name, value: "Ali" }] });
    await send("1");
    await send("customer");
    const sent = fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body).template.components[0].parameters[0]);
    expect(sent).toEqual([{ type: "text", text: "Ali" }, { type: "text", parameter_name: "customer", text: "Ali" }]);
  });

  it("logs Meta's code and message but never the token", async () => {
    answer(401, { error: { code: 190, message: `Malformed access token ${TOKEN}` } });
    const result = await client.sendTextMessage({ ...target, body: "Hello" });
    expect(result).toMatchObject({ status: "failed", errorCode: 190, failure: "rejected" });
    const output = JSON.stringify([logged.mock.calls, result]);
    expect(output).toContain("190");
    expect(output).not.toContain(TOKEN);
  });

  it("separates failures that are safe to retry from unclear ones", async () => {
    answer(400, { error: { code: 130429, message: "Rate limit hit" } });
    expect((await client.sendTextMessage({ ...target, body: "x" })).failure).toBe("retryable");
    answer(500, {});
    expect((await client.sendTextMessage({ ...target, body: "x" })).failure).toBe("unknown");
    fetchMock.mockRejectedValue(Object.assign(new Error("t"), { name: "TimeoutError" }));
    expect((await client.sendTextMessage({ ...target, body: "x" })).failure).toBe("unknown");
    fetchMock.mockRejectedValue(Object.assign(new Error("f"), { cause: { code: "ECONNREFUSED" } }));
    expect((await client.sendTextMessage({ ...target, body: "x" })).failure).toBe("retryable");
  });
});

describe("WhatsAppService.sendMessage", () => {
  const setup = (lastInboundHoursAgo: number | null) => {
    const inbound = lastInboundHoursAgo === null ? null : { sentAt: new Date(Date.now() - lastInboundHoursAgo * HOUR) };
    const messageModel = {
      findOne: jest.fn().mockReturnValue({ sort: () => ({ lean: async () => inbound }) }),
      create: jest.fn(async (doc: object) => ({ _id: "m1", ...doc })),
    };
    const lead = { _id: "lead-1", phone: "+923001234567" };
    const leadModel = { findOne: jest.fn().mockReturnValue(lead), updateOne: jest.fn() };
    const api = {
      sendTextMessage: jest.fn().mockResolvedValue({ status: MessageStatus.SENT, externalId: "wamid.out" }),
      sendTemplateMessage: jest.fn().mockResolvedValue({ status: MessageStatus.SENT, externalId: "wamid.tpl" }),
    };
    const templates = {
      getById: jest.fn().mockResolvedValue({
        type: "whatsapp", isApproved: true, name: "follow_up", language: "en", body: "Hi {{name}}", variables: ["name"],
      }),
      render: () => "Hi Ali",
    };
    const integrations = {
      getActiveWhatsAppIntegration: async () => ({ settings: {}, credentials: { accessToken: TOKEN, phoneNumberId: "111" } }),
    };
    const service = new WhatsAppService(
      leadModel as never, messageModel as never, integrations as never, {} as never, api as never,
      { record: jest.fn() } as never, templates as never, {} as never,
    );
    return { api, messageModel, send: (dto: object) => service.sendMessage("507f1f77bcf86cd799439011", "user", { leadId: "507f1f77bcf86cd799439012", ...dto }) };
  };

  it("sends free-form text within 24 hours", async () => {
    const { api, send } = setup(23);
    await send({ body: "Hello" });
    expect(api.sendTextMessage).toHaveBeenCalled();
  });

  it.each([25, null])("refuses free-form text outside the window (%s hours)", async (hours) => {
    const { api, messageModel, send } = setup(hours);
    await expect(send({ body: "Hello" })).rejects.toThrow(/24 hours/);
    expect(api.sendTextMessage).not.toHaveBeenCalled();
    if (hours) expect(messageModel.findOne).toHaveBeenCalledWith(expect.objectContaining({ direction: MessageDirection.INBOUND }));
  });

  it("sends an approved template outside the window, with its variables filled in", async () => {
    const { api, send } = setup(25);
    await expect(send({ templateId: "t1" })).rejects.toThrow(/name/);
    await send({ templateId: "t1", variables: { name: "Ali" } });
    expect(api.sendTemplateMessage).toHaveBeenCalledWith(
      expect.objectContaining({ name: "follow_up", parameters: [{ name: "name", value: "Ali" }] }),
    );
  });
});

describe("WhatsAppReplyService", () => {
  interface Draft { _id: string; status: string; sendAttemptedAt?: Date; to: string; body: string; leadId: string; errorMessage?: string }

  /** Keeps the one reply row in memory, with the same atomic claim MongoDB gives us. */
  const setup = (options: { draft?: Draft; human?: boolean; hoursAgo?: number } = {}) => {
    const row: { draft: Draft | null } = { draft: options.draft ?? null };
    const inbound = {
      _id: "in-1", externalId: "wamid.in", leadId: "lead-1", from: "+923001", to: "+923009",
      sentAt: new Date(Date.now() - (options.hoursAgo ?? 0) * HOUR),
    };
    const lean = (value: unknown) => ({ lean: async () => (value ? { ...value } : null) });
    const apply = (update: Record<string, unknown>) => {
      if (update.$unset) delete row.draft!.sendAttemptedAt;
      else Object.assign(row.draft!, update);
    };
    const messageModel = {
      findOne: jest.fn((filter: { inReplyTo?: string }) => lean(filter.inReplyTo ? row.draft : inbound)),
      find: () => ({ sort: () => ({ limit: () => ({ select: () => ({ lean: async () => [{ direction: "inbound", body: "Hi" }] }) }) }) }),
      exists: jest.fn(async (filter: { direction: string }) => (filter.direction === "outbound" && options.human ? { _id: "h" } : null)),
      create: jest.fn(async (doc: Omit<Draft, "_id">) => {
        if (row.draft) throw Object.assign(new Error("E11000"), { code: 11000 });
        row.draft = { _id: "out-1", ...doc };
        return { ...row.draft };
      }),
      updateOne: jest.fn(async (_filter: object, update: Record<string, unknown>) => apply(update)),
      deleteOne: jest.fn(async () => { row.draft = null; }),
      findOneAndUpdate: jest.fn(async (_filter: object, update: Record<string, unknown>) => {
        if (!row.draft || row.draft.status !== "pending" || row.draft.sendAttemptedAt) return null;
        apply(update);
        return row.draft;
      }),
    };
    const api = { sendTextMessage: jest.fn().mockResolvedValue({ status: MessageStatus.SENT, externalId: "wamid.out" }) };
    const agent = { name: "test", reply: jest.fn().mockResolvedValue({ reply: "Which area?", model: "test", usage: { latencyMs: 1 } }) };
    const known = { name: null, requirement: "plot", location: null, timeline: null, budget: null };
    const extraction = { updateLeadFromConversation: jest.fn().mockResolvedValue(known) };
    const service = new WhatsAppReplyService(
      messageModel as never,
      { findOne: () => lean({ _id: "lead-1" }), updateOne: jest.fn() } as never,
      { findById: () => ({ select: () => lean({ name: "Acme" }) }) } as never,
      agent as never,
      extraction as never,
      { getActiveWhatsAppIntegration: async () => ({ credentials: { accessToken: TOKEN, phoneNumberId: "111" } }) } as never,
      api as never,
      { record: jest.fn() } as never,
    );
    return { row, api, agent, extraction, known, run: (last = false) => service.replyTo("org", "in-1", last) };
  };
  const pending = (extra: Partial<Draft> = {}): Draft => ({ _id: "out-1", status: "pending", to: "+1", body: "Saved text", leadId: "lead-1", ...extra });

  it("reads details, passes them with the history to the agent, and sends once", async () => {
    const t = setup();
    expect(await t.run()).toBe("sent");
    expect(t.agent.reply).toHaveBeenCalledWith({ businessName: "Acme", messages: [{ role: "customer", text: "Hi" }], known: t.known });
    expect(await t.run()).toMatch(/already answered/);
    expect(t.api.sendTextMessage).toHaveBeenCalledTimes(1);
  });

  it("does not send again after a crash between sending and saving the result", async () => {
    const t = setup({ draft: pending({ sendAttemptedAt: new Date() }) });
    await t.run();
    expect(t.api.sendTextMessage).not.toHaveBeenCalled();
    expect(t.row.draft).toMatchObject({ status: "failed", errorMessage: expect.stringContaining("may or may not") });
  });

  it("sends the saved text, without a new AI call, when the crash came before sending", async () => {
    const t = setup({ draft: pending() });
    expect(await t.run()).toBe("sent");
    expect(t.agent.reply).not.toHaveBeenCalled();
    expect(t.api.sendTextMessage).toHaveBeenCalledWith(expect.objectContaining({ body: "Saved text" }));
  });

  it("retries a rate limit but not an unclear failure", async () => {
    const limited = setup();
    limited.api.sendTextMessage.mockResolvedValueOnce({ status: "failed", failure: "retryable", errorMessage: "Rate limit" });
    await expect(limited.run()).rejects.toThrow(RetryableSendError);
    expect(await limited.run()).toBe("sent");

    const unclear = setup();
    unclear.api.sendTextMessage.mockResolvedValue({ status: "failed", failure: "unknown", errorMessage: "timeout" });
    await unclear.run();
    await unclear.run();
    expect(unclear.api.sendTextMessage).toHaveBeenCalledTimes(1);
  });

  it("still answers when reading details fails", async () => {
    const t = setup();
    t.extraction.updateLeadFromConversation.mockRejectedValue(new Error("boom"));
    expect(await t.run()).toBe("sent");
  });

  it("stays silent when a team member answered or the window closed", async () => {
    const human = setup({ human: true });
    expect(await human.run()).toMatch(/team member/);
    const late = setup({ hoursAgo: 25 });
    expect(await late.run()).toMatch(/24-hour/);
    expect(human.api.sendTextMessage).not.toHaveBeenCalled();
    expect(late.agent.reply).not.toHaveBeenCalled();
  });
});
