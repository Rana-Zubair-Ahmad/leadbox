/**
 * Masks personal identifiers before conversation text leaves our servers.
 *
 * The classifier only needs to know *that* a customer shared a phone number or
 * email (a strong buying signal), not the value itself. Masking keeps customer
 * data out of third-party requests and logs.
 */

const PATTERNS: Array<{ token: string; regex: RegExp }> = [
  // Emails first, so their digits are not caught by the phone pattern.
  { token: "[EMAIL]", regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi },
  // Pakistani CNIC: 12345-1234567-1 (with or without dashes).
  { token: "[CNIC]", regex: /\b\d{5}-?\d{7}-?\d\b/g },
  // IBAN-style account numbers (e.g. PK36SCBL0000001123456702).
  { token: "[ACCOUNT]", regex: /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g },
  // Long card/account numbers: 13–19 digits, optionally grouped.
  { token: "[CARD]", regex: /\b(?:\d[ -]?){13,19}\b/g },
  // Phone numbers: optional +, then 10–14 digits with optional spaces/dashes.
  { token: "[PHONE]", regex: /\+?\d(?:[\s-]?\d){9,13}\b/g },
];

export function maskPii(text: string): string {
  return PATTERNS.reduce((out, { token, regex }) => out.replace(regex, token), text);
}
