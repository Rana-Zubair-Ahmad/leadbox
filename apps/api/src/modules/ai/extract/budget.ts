import { ExtractedBudget } from "@leadbox/shared";

/**
 * Finds the budget a customer mentions, for the keyword-rules extractor and as
 * a cross-check. Understands South Asian units ("1.5 crore", "40-50 lakh",
 * "80k", "5 hazar"), currency markers (Rs, PKR, $, AED) and limits
 * ("under", "up to", "tak", "max").
 */

const UNITS: Array<{ regex: RegExp; factor: number; local: boolean }> = [
  { regex: /^(arab)$/i, factor: 1e9, local: true },
  { regex: /^(crores?|cr|karor|karod|کروڑ)$/i, factor: 1e7, local: true },
  { regex: /^(million|mn)$/i, factor: 1e6, local: false },
  { regex: /^(lakhs?|lacs?|lak|لاکھ)$/i, factor: 1e5, local: true },
  { regex: /^(k|thousand|hazar|hazaar|ہزار)$/i, factor: 1e3, local: false },
];

const CURRENCIES: Array<{ regex: RegExp; code: string }> = [
  { regex: /^(rs\.?|pkr|₨|rupees?|rupay|روپے)$/i, code: "PKR" },
  { regex: /^(\$|usd|dollars?)$/i, code: "USD" },
  { regex: /^(aed|dhs?|dirhams?)$/i, code: "AED" },
  { regex: /^(sar|riyals?)$/i, code: "SAR" },
];

const NUM = String.raw`(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)`;
const UNIT = String.raw`(arab|crores?|cr|karor|karod|کروڑ|million|mn|lakhs?|lacs?|lak|لاکھ|k|thousand|hazar|hazaar|ہزار)`;
const PRE = String.raw`(rs\.?|pkr|₨|\$|usd|aed|sar)`;
const POST = String.raw`(rs|rupees?|rupay|روپے|pkr|usd|dollars?|aed|dirhams?|riyals?)`;
const SEP = String.raw`\s?(?:-|–|to|se|سے)\s?`;

const AMOUNT_RE = new RegExp(
  String.raw`(?:${PRE}\s?)?${NUM}\s?(?:${UNIT}(?![a-z]))?(?:${SEP}(?:${PRE}\s?)?${NUM}\s?(?:${UNIT}(?![a-z]))?)?\s?(?:${POST}(?![a-z]))?`,
  "gi",
);

const BUDGET_WORDS = /\b(budget|price|afford|range|paisa|paise|rakam|qeemat|keemat)\b|بجٹ|قیمت/i;
const MAX_WORDS = /\b(under|below|upto|up to|max(imum)?|within|less than|not more than|tak|se kam)\b|تک/i;
const MIN_WORDS = /\b(at least|minimum|min|above|more than|over|se zyada|se ziada)\b/i;

function toNumber(raw: string): number {
  return Number.parseFloat(raw.replace(/,/g, ""));
}

function unitFor(raw?: string) {
  return raw ? UNITS.find((u) => u.regex.test(raw)) : undefined;
}

function currencyFor(raw?: string): string | null {
  if (!raw) return null;
  return CURRENCIES.find((c) => c.regex.test(raw.trim()))?.code ?? null;
}

/** Returns the last budget mentioned in the text, or null. */
export function parseBudget(text: string): ExtractedBudget | null {
  let found: ExtractedBudget | null = null;

  for (const m of text.matchAll(AMOUNT_RE)) {
    const [whole, pre1, n1, u1, pre2, n2, u2, post] = m;
    const unit1 = unitFor(u1) ?? (n2 ? unitFor(u2) : undefined);
    const unit2 = unitFor(u2) ?? unit1;
    const currency = currencyFor(pre1) ?? currencyFor(pre2) ?? currencyFor(post);

    const start = m.index ?? 0;
    const context = text.slice(Math.max(0, start - 30), start + whole.length + 20);
    const hasMarker = Boolean(unit1 || unit2 || currency);
    const a = toNumber(n1) * (unit1?.factor ?? 1);
    // Plain numbers ("10 marla", "phase 6") are only a budget when the message talks about money.
    if (!hasMarker && !(BUDGET_WORDS.test(context) && a >= 1000)) continue;
    if (!Number.isFinite(a) || a <= 0) continue;

    const b = n2 ? toNumber(n2) * (unit2?.factor ?? 1) : null;
    let min: number | null = a;
    let max: number | null = b ?? a;
    if (b !== null && b < a) [min, max] = [b, a];

    const before = text.slice(Math.max(0, start - 25), start);
    const after = text.slice(start + whole.length, start + whole.length + 12);
    if (b === null && (MAX_WORDS.test(before) || MAX_WORDS.test(after))) min = null;
    else if (b === null && MIN_WORDS.test(before)) max = null;

    found = {
      min,
      max,
      currency: currency ?? (unit1?.local || unit2?.local ? "PKR" : null),
      text: whole.trim(),
    };
  }
  return found;
}
