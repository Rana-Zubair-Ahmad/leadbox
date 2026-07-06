/** Normalize phone numbers for consistent lookup (E.164-ish). */
export function normalizePhone(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return trimmed;
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return hasPlus ? `+${digits}` : digits;
}

/** Compare two phone values after normalization. */
export function phonesMatch(a: string, b: string): boolean {
  const na = normalizePhone(a).replace(/^\+/, "");
  const nb = normalizePhone(b).replace(/^\+/, "");
  return na === nb;
}
