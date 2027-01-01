/** Graph API version used when WHATSAPP_API_VERSION is not set. Meta retires versions after about two years. */
export const DEFAULT_WHATSAPP_API_VERSION = "v26.0";

const CREDENTIALS = ["WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_BUSINESS_ACCOUNT_ID", "WHATSAPP_ACCESS_TOKEN"] as const;

/**
 * Checks the WhatsApp settings once at startup (ConfigModule `validate`).
 *
 * Production needs the full set. In development everything may be left out (the dev
 * simulator still works), but a half-filled set is an error. Messages name the
 * variables only and never include their values.
 */
export function validateEnv(env: Record<string, unknown>): Record<string, unknown> {
  const value = (name: string) => String(env[name] ?? "").trim();
  const production = value("NODE_ENV") === "production";
  const errors: string[] = [];

  if (production || CREDENTIALS.some((name) => value(name))) {
    for (const name of [...CREDENTIALS, "WHATSAPP_APP_SECRET"]) {
      if (!value(name)) errors.push(`${name} is required`);
    }
    // WHATSAPP_WEBHOOK_VERIFY_TOKEN is the older name and still works.
    if (!value("WHATSAPP_VERIFY_TOKEN") && !value("WHATSAPP_WEBHOOK_VERIFY_TOKEN")) {
      errors.push("WHATSAPP_VERIFY_TOKEN is required");
    }
  }
  for (const name of ["WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_BUSINESS_ACCOUNT_ID"]) {
    if (value(name) && !/^\d+$/.test(value(name))) errors.push(`${name} must contain digits only`);
  }
  if (value("WHATSAPP_API_VERSION") && !/^v\d+\.\d+$/.test(value("WHATSAPP_API_VERSION"))) {
    errors.push(`WHATSAPP_API_VERSION must look like ${DEFAULT_WHATSAPP_API_VERSION}`);
  }
  if (value("WHATSAPP_ORGANIZATION_ID") && !/^[a-f\d]{24}$/i.test(value("WHATSAPP_ORGANIZATION_ID"))) {
    errors.push("WHATSAPP_ORGANIZATION_ID must be a 24-character organization id");
  }
  if (production && value("WHATSAPP_DEV_MODE") === "true") {
    errors.push("WHATSAPP_DEV_MODE must not be true in production (messages would not be sent)");
  }

  if (errors.length) throw new Error(`Invalid environment:\n- ${errors.join("\n- ")}`);
  return env;
}
