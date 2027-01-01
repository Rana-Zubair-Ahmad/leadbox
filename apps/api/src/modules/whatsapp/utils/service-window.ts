/** WhatsApp allows free-form messages only within 24 hours of the customer's last message. */
export const SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;

export function windowExpiresAt(lastInboundAt?: Date | null): Date | null {
  return lastInboundAt ? new Date(lastInboundAt.getTime() + SERVICE_WINDOW_MS) : null;
}

export function isWindowOpen(lastInboundAt?: Date | null, now = Date.now()): boolean {
  const expires = windowExpiresAt(lastInboundAt);
  return expires !== null && expires.getTime() > now;
}
