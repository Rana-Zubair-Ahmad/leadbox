import { ExtractedBudget } from "@leadbox/shared";
import { IntentClassificationError, IntentPrediction } from "../intent/intent.types";
import { parsePredictionObject } from "../intent/parse-prediction";
import { ExtractedFields } from "./extraction.types";

const PLACEHOLDER = /^(n\/?a|none|null|unknown|not (stated|mentioned|given)|-|customer)$/i;

function text(value: unknown, max = 160): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && !PLACEHOLDER.test(trimmed) ? trimmed.slice(0, max) : null;
}

function amount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : null;
}

function parseBudgetObject(value: unknown): ExtractedBudget | null {
  if (!value || typeof value !== "object") return null;
  const b = value as Record<string, unknown>;
  if (b.mentioned !== true) return null;
  let min = amount(b.min);
  let max = amount(b.max);
  if (min === null && max === null) return null;
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  const currency = typeof b.currency === "string" && /^[A-Za-z]{3}$/.test(b.currency.trim())
    ? b.currency.trim().toUpperCase()
    : null;
  return { min, max, currency, text: text(b.text, 80) ?? "" };
}

/** Validates the extractor's JSON answer. Intent fields reuse the classifier's checks. */
export function parseExtraction(raw: string): { fields: ExtractedFields; prediction: IntentPrediction } {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new IntentClassificationError("Model output is not valid JSON", "invalid_output");
  }
  const prediction = parsePredictionObject(data);
  const o = data as Record<string, unknown>;
  return {
    prediction,
    fields: {
      name: text(o.customer_name, 80),
      budget: parseBudgetObject(o.budget),
      requirement: text(o.requirement),
      location: text(o.location, 120),
      timeline: text(o.timeline, 80),
    },
  };
}
