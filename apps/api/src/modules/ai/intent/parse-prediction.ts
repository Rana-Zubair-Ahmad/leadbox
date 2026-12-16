import { IntentLabel } from "@leadbox/shared";
import {
  clampScoreToLabel,
  INTENT_LANGUAGES,
  IntentClassificationError,
  IntentLanguage,
  IntentPrediction,
} from "./intent.types";

const LABELS = new Set<string>(Object.values(IntentLabel));
const LANGUAGES = new Set<string>(INTENT_LANGUAGES);

/**
 * Validates the model's JSON answer and normalises it.
 *
 * Structured outputs guarantee the shape, but we still validate: it costs
 * nothing, protects against schema drift, and lets us enforce rules JSON
 * schema cannot express (the score must sit inside the label's band).
 */
export function parsePrediction(raw: string): IntentPrediction {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new IntentClassificationError("Model output is not valid JSON", "invalid_output");
  }
  return parsePredictionObject(data);
}

/** Validates an already-parsed answer object (also used by the lead extractor). */
export function parsePredictionObject(data: unknown): IntentPrediction {
  if (!data || typeof data !== "object") {
    throw new IntentClassificationError("Model output is not an object", "invalid_output");
  }
  const o = data as Record<string, unknown>;

  if (typeof o.label !== "string" || !LABELS.has(o.label)) {
    throw new IntentClassificationError(`Unknown label: ${String(o.label)}`, "invalid_output");
  }
  const label = o.label as IntentLabel;
  const reason = typeof o.reason === "string" ? o.reason.trim() : "";
  if (!reason) {
    throw new IntentClassificationError("Missing reason", "invalid_output");
  }

  return {
    label,
    score: clampScoreToLabel(label, typeof o.score === "number" ? o.score : Number.NaN),
    reason: reason.slice(0, 300),
    nextAction: typeof o.next_action === "string" ? o.next_action.trim().slice(0, 300) : "",
    language: (typeof o.language === "string" && LANGUAGES.has(o.language)
      ? o.language
      : "other") as IntentLanguage,
    signals: Array.isArray(o.signals)
      ? o.signals.filter((s): s is string => typeof s === "string").slice(0, 4).map((s) => s.slice(0, 120))
      : [],
  };
}
