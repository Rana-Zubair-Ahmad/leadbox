import { NestExpressApplication } from "@nestjs/platform-express";

/** Meta's callback URL. Served without the api/v1 prefix. */
export const WHATSAPP_WEBHOOK_PATH = "webhooks/whatsapp";

/** Prefix and body parsing. Create the app with `rawBody: true`: the webhook signature needs the exact bytes. */
export function configureHttp(app: NestExpressApplication): void {
  app.setGlobalPrefix("api/v1", { exclude: [WHATSAPP_WEBHOOK_PATH] });
  // Meta batches events into payloads of up to 3 MB; Express stops at 100 KB by default.
  app.useBodyParser("json", { limit: "3mb" });
}

/** Hides the webhook verify token, which Meta sends in the query string, from request logs. */
export function redactRequestLog<T extends { url?: string; query?: unknown }>(req: T): T {
  if (!req.url?.includes("hub.")) return req;
  return { ...req, url: req.url.split("?")[0], query: "[redacted]" };
}
