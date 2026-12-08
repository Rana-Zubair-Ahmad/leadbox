/**
 * Lead-intent evaluation.
 *
 * Runs a classifier over the labelled conversations in intent-dataset.jsonl and
 * reports how often it agrees with the human labels — overall, per label, per
 * language — plus cost and latency. Writes a Markdown report and the raw
 * predictions to eval/results/.
 *
 * Usage (from apps/api):
 *   pnpm eval:intent                      # rules baseline (free, no key needed)
 *   pnpm eval:intent --provider claude    # Claude (needs ANTHROPIC_API_KEY or `ant auth login`; costs money)
 *   pnpm eval:intent --provider claude --effort medium --limit 10
 *   pnpm eval:intent --min-accuracy 0.8   # exit 1 if accuracy is below 80% (for CI)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { IntentLabel } from "@leadbox/shared";
import { ClaudeIntentClassifier, DEFAULT_INTENT_MODEL } from "../src/modules/ai/intent/claude-intent.classifier";
import { ConversationMessage, IntentClassifier, IntentPrediction } from "../src/modules/ai/intent/intent.types";
import { PROMPT_VERSION } from "../src/modules/ai/intent/prompt";
import { RulesIntentClassifier } from "../src/modules/ai/intent/rules-intent.classifier";

interface Example {
  id: string;
  label: IntentLabel;
  language: string;
  domain: string;
  note?: string;
  messages: ConversationMessage[];
}

interface Row {
  example: Example;
  prediction?: IntentPrediction;
  error?: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

/** USD per million tokens. Update if pricing changes (claude.com/pricing). */
const PRICES: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};

const LABELS = Object.values(IntentLabel);
const EVAL_DIR = __dirname;

function parseArgs(argv: string[]) {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) args[argv[i].slice(2)] = argv[i + 1] ?? "";
  }
  return {
    provider: (args.provider ?? "rules") as "rules" | "claude",
    model: args.model ?? DEFAULT_INTENT_MODEL,
    effort: (args.effort ?? "low") as "low" | "medium" | "high",
    limit: args.limit ? Number(args.limit) : undefined,
    concurrency: Number(args.concurrency ?? 4),
    minAccuracy: args["min-accuracy"] ? Number(args["min-accuracy"]) : undefined,
    dataset: args.dataset ?? join(EVAL_DIR, "intent-dataset.jsonl"),
  };
}

function loadDataset(path: string): Example[] {
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as Example);
}

/** Runs tasks with a fixed number in flight — fast, but polite to rate limits. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const percentile = (values: number[], p: number) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
};

function metrics(rows: Row[]) {
  const scored = rows.filter((r) => r.prediction);
  const correct = scored.filter((r) => r.prediction!.label === r.example.label).length;

  const perLabel = LABELS.map((label) => {
    const tp = scored.filter((r) => r.example.label === label && r.prediction!.label === label).length;
    const predicted = scored.filter((r) => r.prediction!.label === label).length;
    const actual = scored.filter((r) => r.example.label === label).length;
    const precision = predicted ? tp / predicted : 0;
    const recall = actual ? tp / actual : 0;
    const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
    return { label, precision, recall, f1, support: actual };
  });

  const confusion = LABELS.map((actual) =>
    LABELS.map((predicted) =>
      scored.filter((r) => r.example.label === actual && r.prediction!.label === predicted).length,
    ),
  );

  const languages = [...new Set(rows.map((r) => r.example.language))].sort();
  const perLanguage = languages.map((language) => {
    const subset = scored.filter((r) => r.example.language === language);
    const ok = subset.filter((r) => r.prediction!.label === r.example.label).length;
    return { language, accuracy: subset.length ? ok / subset.length : 0, n: subset.length };
  });

  // Worst kind of mistake for a sales team: a buyer dropped, or a decliner chased.
  const severe = scored.filter(
    (r) =>
      (r.example.label === IntentLabel.HOT && r.prediction!.label === IntentLabel.NOT_INTERESTED) ||
      (r.example.label === IntentLabel.NOT_INTERESTED && r.prediction!.label === IntentLabel.HOT),
  ).length;

  return {
    n: rows.length,
    scored: scored.length,
    errors: rows.length - scored.length,
    accuracy: scored.length ? correct / rows.length : 0,
    macroF1: perLabel.reduce((sum, l) => sum + l.f1, 0) / LABELS.length,
    perLabel,
    confusion,
    perLanguage,
    severe,
    inputTokens: rows.reduce((s, r) => s + r.inputTokens, 0),
    outputTokens: rows.reduce((s, r) => s + r.outputTokens, 0),
    p50: percentile(rows.map((r) => r.latencyMs), 50),
    p95: percentile(rows.map((r) => r.latencyMs), 95),
  };
}

function report(name: string, opts: ReturnType<typeof parseArgs>, rows: Row[], m: ReturnType<typeof metrics>): string {
  const price = PRICES[opts.model];
  const cost =
    opts.provider === "claude" && price
      ? (m.inputTokens * price.input + m.outputTokens * price.output) / 1_000_000
      : 0;
  const lines: string[] = [];
  lines.push(`# Intent eval — ${name}`, "");
  lines.push(`- Date: ${new Date().toISOString()}`);
  lines.push(`- Classifier: \`${name}\`${opts.provider === "claude" ? ` (effort ${opts.effort}, prompt ${PROMPT_VERSION})` : ""}`);
  lines.push(`- Dataset: ${m.n} conversations (synthetic, hand-labelled)`, "");
  lines.push("## Headline", "");
  lines.push("| Metric | Value |", "|---|---|");
  lines.push(`| Accuracy | **${pct(m.accuracy)}** (${Math.round(m.accuracy * m.n)}/${m.n}) |`);
  lines.push(`| Macro F1 | ${m.macroF1.toFixed(3)} |`);
  lines.push(`| Severe errors (hot ↔ not interested) | ${m.severe} |`);
  lines.push(`| Failed calls | ${m.errors} |`);
  lines.push(`| Latency p50 / p95 | ${m.p50} ms / ${m.p95} ms |`);
  if (opts.provider === "claude") {
    lines.push(`| Tokens in / out | ${m.inputTokens} / ${m.outputTokens} |`);
    lines.push(`| Cost | ${price ? `$${cost.toFixed(4)} total, $${(cost / m.n).toFixed(5)} per conversation` : "unknown model price"} |`);
  }
  lines.push("", "## Per label", "", "| Label | Precision | Recall | F1 | n |", "|---|---|---|---|---|");
  for (const l of m.perLabel) lines.push(`| ${l.label} | ${pct(l.precision)} | ${pct(l.recall)} | ${l.f1.toFixed(2)} | ${l.support} |`);
  lines.push("", "## Confusion matrix (rows = human label, columns = predicted)", "");
  lines.push(`| | ${LABELS.join(" | ")} |`, `|---|${LABELS.map(() => "---").join("|")}|`);
  m.confusion.forEach((row, i) => lines.push(`| **${LABELS[i]}** | ${row.join(" | ")} |`));
  lines.push("", "## Per language", "", "| Language | Accuracy | n |", "|---|---|---|");
  for (const l of m.perLanguage) lines.push(`| ${l.language} | ${pct(l.accuracy)} | ${l.n} |`);

  const misses = rows.filter((r) => !r.prediction || r.prediction.label !== r.example.label);
  lines.push("", `## Mistakes (${misses.length})`, "");
  if (misses.length === 0) lines.push("None.");
  for (const r of misses) {
    const lastCustomer = [...r.example.messages].reverse().find((msg) => msg.role === "customer")?.text ?? "";
    lines.push(
      `- **${r.example.id}** (${r.example.language}) expected **${r.example.label}**, got **${r.prediction?.label ?? "ERROR"}**` +
        (r.error ? ` — ${r.error}` : ` — ${r.prediction!.reason}`),
      `  - Last customer message: "${lastCustomer}"${r.example.note ? `\n  - Note: ${r.example.note}` : ""}`,
    );
  }
  return lines.join("\n") + "\n";
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  let examples = loadDataset(opts.dataset);
  if (opts.limit) examples = examples.slice(0, opts.limit);

  const classifier: IntentClassifier =
    opts.provider === "claude"
      ? new ClaudeIntentClassifier({ model: opts.model, effort: opts.effort })
      : new RulesIntentClassifier();
  const concurrency = opts.provider === "claude" ? opts.concurrency : 1;

  console.log(`Evaluating ${classifier.name} on ${examples.length} conversations…`);
  let done = 0;
  const rows = await mapLimit(examples, concurrency, async (example): Promise<Row> => {
    try {
      const result = await classifier.classify(example.messages);
      process.stdout.write(`\r${++done}/${examples.length}`);
      return { example, prediction: result.prediction, ...result.usage };
    } catch (err) {
      process.stdout.write(`\r${++done}/${examples.length}`);
      return { example, error: (err as Error).message, inputTokens: 0, outputTokens: 0, latencyMs: 0 };
    }
  });
  console.log("");

  const m = metrics(rows);
  const name = opts.provider === "claude" ? `${opts.model}-${opts.effort}` : classifier.name;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const resultsDir = join(EVAL_DIR, "results");
  mkdirSync(resultsDir, { recursive: true });
  const base = join(resultsDir, `${name}-${stamp}`);
  writeFileSync(`${base}.md`, report(name, opts, rows, m));
  writeFileSync(
    `${base}.json`,
    JSON.stringify(
      rows.map((r) => ({ id: r.example.id, expected: r.example.label, ...r.prediction, error: r.error, latencyMs: r.latencyMs })),
      null,
      2,
    ),
  );

  console.log(`Accuracy ${pct(m.accuracy)} · macro F1 ${m.macroF1.toFixed(3)} · severe errors ${m.severe} · failed ${m.errors}`);
  for (const l of m.perLanguage) console.log(`  ${l.language.padEnd(11)} ${pct(l.accuracy)} (n=${l.n})`);
  console.log(`Report: ${base}.md`);

  if (opts.minAccuracy !== undefined && m.accuracy < opts.minAccuracy) {
    console.error(`Accuracy ${pct(m.accuracy)} is below the required ${pct(opts.minAccuracy)}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
