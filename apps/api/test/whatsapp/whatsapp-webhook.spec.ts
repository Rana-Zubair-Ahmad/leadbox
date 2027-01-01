import { getQueueToken } from "@nestjs/bullmq";
import { ConfigService } from "@nestjs/config";
import { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import { createHmac } from "node:crypto";
import request from "supertest";
import { configureHttp, redactRequestLog } from "../../src/config/http.config";
import { WhatsAppWebhookService } from "../../src/modules/whatsapp/services/whatsapp-webhook.service";
import { WhatsAppWebhookController } from "../../src/modules/whatsapp/whatsapp-webhook.controller";
import { WHATSAPP_INBOUND_QUEUE, WHATSAPP_STATUS_QUEUE } from "../../src/modules/whatsapp/whatsapp.constants";

const SECRET = "test-app-secret";
const PATH = "/webhooks/whatsapp";

const text = (id: string, from: string, body: string) => ({ id, from, type: "text", timestamp: "1767225600", text: { body } });
const change = (value: Record<string, unknown>) => ({
  field: "messages",
  value: { metadata: { phone_number_id: "111", display_phone_number: "923009876543" }, ...value },
});
const payload = {
  object: "whatsapp_business_account",
  entry: [
    {
      changes: [
        change({
          contacts: [{ wa_id: "923001", profile: { name: "Ahmed" } }],
          messages: [text("wamid.1", "923001", "Hi"), text("wamid.2", "923002", "Price?")],
        }),
        change({ statuses: [{ id: "wamid.out", status: "delivered", timestamp: "1767225600" }] }),
      ],
    },
    {
      changes: [
        change({
          messages: [
            { id: "wamid.3", from: "923003", type: "image", image: { caption: "my plot", mime_type: "image/jpeg" } },
            { id: "wamid.4", from: "923003", type: "something_new" },
            { type: "text" },
          ],
        }),
      ],
    },
  ],
};
const sign = (body: string, secret = SECRET) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

describe("WhatsApp webhook", () => {
  const inbound = { addBulk: jest.fn().mockResolvedValue([]) };
  const status = { addBulk: jest.fn().mockResolvedValue([]) };
  let env: Record<string, string | undefined>;
  let app: NestExpressApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [WhatsAppWebhookController],
      providers: [
        WhatsAppWebhookService,
        { provide: ConfigService, useValue: { get: (key: string) => env[key] } },
        { provide: getQueueToken(WHATSAPP_INBOUND_QUEUE), useValue: inbound },
        { provide: getQueueToken(WHATSAPP_STATUS_QUEUE), useValue: status },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ rawBody: true, logger: false });
    configureHttp(app);
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    env = { WHATSAPP_VERIFY_TOKEN: "my-token", WHATSAPP_APP_SECRET: SECRET };
  });

  const http = () => request(app.getHttpServer());
  const post = (body: string, signature?: string) => {
    const req = http().post(PATH).set("Content-Type", "application/json");
    return (signature ? req.set("X-Hub-Signature-256", signature) : req).send(body);
  };

  describe("verification", () => {
    const query = { "hub.mode": "subscribe", "hub.verify_token": "my-token", "hub.challenge": "12345" };

    it("returns the challenge as plain text", async () => {
      const res = await http().get(PATH).query(query).expect(200);
      expect(res.text).toBe("12345");
      expect(res.headers["content-type"]).toMatch(/^text\/plain/);
    });

    it.each([
      ["a wrong token", { ...query, "hub.verify_token": "nope" }],
      ["a wrong mode", { ...query, "hub.mode": "unsubscribe" }],
      ["no parameters", {}],
    ])("rejects %s", (_name, q) => http().get(PATH).query(q).expect(403));

    it("rejects everything when no token is configured, including the old default", async () => {
      env = {};
      await http().get(PATH).query({ ...query, "hub.verify_token": "leadbox-dev" }).expect(403);
    });

    it("still accepts the older variable name", async () => {
      env = { WHATSAPP_WEBHOOK_VERIFY_TOKEN: "my-token" };
      await http().get(PATH).query(query).expect(200);
    });

    it("keeps the token out of request logs", () => {
      const logged = redactRequestLog({ url: `${PATH}?hub.verify_token=my-token`, query: { "hub.verify_token": "my-token" } });
      expect(JSON.stringify(logged)).not.toContain("my-token");
    });
  });

  describe("events", () => {
    it("accepts a valid signature with 200 and queues each message and status separately", async () => {
      const body = JSON.stringify(payload);
      await post(body, sign(body)).expect(200);

      const jobs = inbound.addBulk.mock.calls[0][0];
      expect(jobs.map((j: { opts: { jobId: string } }) => j.opts.jobId)).toEqual([
        "message-wamid.1", "message-wamid.2", "message-wamid.3", "message-wamid.4",
      ]);
      expect(jobs[0].data).toMatchObject({ from: "923001", contactName: "Ahmed", body: "Hi", sentAt: "2026-01-01T00:00:00.000Z" });
      expect(jobs[1].data.contactName).toBeUndefined();
      expect(jobs[2].data).toMatchObject({ type: "image", body: "[image] my plot", mediaMimeType: "image/jpeg" });
      expect(jobs[3].data).toMatchObject({ type: "something_new", body: "[something_new]" });
      expect(status.addBulk.mock.calls[0][0][0].data).toMatchObject({ externalId: "wamid.out", status: "delivered" });
    });

    it("checks the signature against the exact bytes received", async () => {
      const spaced = JSON.stringify(payload, null, 2);
      await post(spaced, sign(JSON.stringify(payload))).expect(403);
      await post(spaced, sign(spaced)).expect(200);
    });

    it("rejects missing, wrong and malformed signatures", async () => {
      const body = JSON.stringify(payload);
      await post(body).expect(403);
      await post(body, sign(body, "other-secret")).expect(403);
      await post(body, "sha256=abc").expect(403);
      expect(inbound.addBulk).not.toHaveBeenCalled();
    });

    it("rejects events when the app secret is not configured", async () => {
      env = { WHATSAPP_VERIFY_TOKEN: "my-token" };
      const body = JSON.stringify(payload);
      await post(body, sign(body, "")).expect(403);
    });

    it("accepts batches over Express's default 100 KB limit", async () => {
      const body = JSON.stringify({ ...payload, padding: "x".repeat(300_000) });
      await post(body, sign(body)).expect(200);
    });

    it("answers 503 when the queue fails, so Meta delivers again", async () => {
      inbound.addBulk.mockRejectedValueOnce(new Error("redis down"));
      const body = JSON.stringify(payload);
      await post(body, sign(body)).expect(503);
    });

    it("ignores events for other products", async () => {
      const body = JSON.stringify({ object: "page", entry: [{}] });
      await post(body, sign(body)).expect(200);
      expect(inbound.addBulk).not.toHaveBeenCalled();
    });
  });
});
