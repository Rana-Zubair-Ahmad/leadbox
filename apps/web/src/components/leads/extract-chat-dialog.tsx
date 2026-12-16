"use client";

import { useMemo, useState } from "react";
import {
  guessChatCustomer,
  IntentSource,
  parseWhatsAppChat,
  type ExtractedBudget,
  type LeadExtractionResult,
} from "@leadbox/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { INTENT_STYLES } from "@/components/leads/intent-badge";
import { extractLeadFromChat } from "@/lib/api/leads";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

const MAX_CHARS = 40_000;

const SAMPLE_CHAT = `12/08/2026, 10:15 pm - Ali (Agent): Assalam o alaikum! DHA Phase 6 mein plots available hain. Aap ko kis size ka chahiye?
12/08/2026, 10:21 pm - +92 333 1112222: Walaikum salam. Mera naam Bilal Ahmed hai
12/08/2026, 10:22 pm - +92 333 1112222: 10 marla chahiye, corner ho to behtar
12/08/2026, 10:22 pm - +92 333 1112222: Budget 1.5 crore tak hai
12/08/2026, 10:25 pm - Ali (Agent): Corner 10 marla 1.65 crore hai, normal 1.45 crore
12/08/2026, 10:31 pm - +92 333 1112222: 1.45 wala theek hai. Kal site visit kar sakte hain? Token ready hai`;

interface ExtractChatDialogProps {
  /** Called on close if any lead was saved, so the board can refresh. */
  onSaved: () => void;
  onClose: () => void;
}

/** Formats an amount; lakh/crore for PKR and INR, otherwise the browser's currency format. */
function formatAmount(n: number, currency: string | null): string {
  if (currency === "PKR" || currency === "INR") {
    const prefix = currency === "PKR" ? "Rs " : "₹";
    if (n >= 1e7) return `${prefix}${+(n / 1e7).toFixed(2)} crore`;
    if (n >= 1e5) return `${prefix}${+(n / 1e5).toFixed(2)} lakh`;
    return `${prefix}${n.toLocaleString()}`;
  }
  if (currency) {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
    } catch {
      /* unknown code: fall through */
    }
  }
  return n.toLocaleString();
}

function formatBudget(b: ExtractedBudget | null): string | null {
  if (!b) return null;
  if (b.min !== null && b.max !== null && b.min !== b.max) {
    return `${formatAmount(b.min, b.currency)} – ${formatAmount(b.max, b.currency)}`;
  }
  if (b.max !== null) return `${b.min === null ? "Up to " : ""}${formatAmount(b.max, b.currency)}`;
  if (b.min !== null) return `From ${formatAmount(b.min, b.currency)}`;
  return null;
}

/** Paste a WhatsApp chat; get the customer's details and interest as JSON, saved as a lead. */
export function ExtractChatDialog({ onSaved, onClose }: ExtractChatDialogProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const [chat, setChat] = useState("");
  const [customerOverride, setCustomerOverride] = useState<string | null>(null);
  const [save, setSave] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LeadExtractionResult | null>(null);
  const [showJson, setShowJson] = useState(false);
  // Refresh the board only when the dialog closes: reloading while it is open re-mounts it and loses the result.
  const [savedAny, setSavedAny] = useState(false);
  const close = () => {
    if (savedAny) onSaved();
    onClose();
  };

  // Parse as the user types, so they can see who is in the chat and pick the customer.
  const parsed = useMemo(() => parseWhatsAppChat(chat), [chat]);
  const guessed = useMemo(
    () => guessChatCustomer(parsed.participants, user ? [`${user.firstName} ${user.lastName}`, user.firstName] : []),
    [parsed.participants, user],
  );
  const names = parsed.participants.map((p) => p.name);
  const customerName = customerOverride && names.includes(customerOverride) ? customerOverride : guessed;

  const handleExtract = async () => {
    if (!accessToken || !customerName) return;
    setLoading(true);
    setError(null);
    try {
      const res = await extractLeadFromChat(accessToken, { chat, customerName, save });
      setResult(res);
      if (res.lead) setSavedAny(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read this chat");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setResult(null);
    setChat("");
    setCustomerOverride(null);
    setShowJson(false);
    setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-lg border border-border bg-card shadow-lg">
        <div className="flex items-start justify-between gap-4 border-b border-border p-5">
          <div>
            <h3 className="text-lg font-semibold">✨ Extract lead from chat</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Paste a WhatsApp chat (or an exported .txt). AI pulls out the name, budget and how interested they are.
            </p>
          </div>
          <button onClick={close} className="text-muted-foreground hover:text-foreground" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

          {!result ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="chat">WhatsApp chat</Label>
                  <button
                    type="button"
                    className="text-xs text-primary hover:underline"
                    onClick={() => {
                      setChat(SAMPLE_CHAT);
                      setCustomerOverride(null);
                    }}
                  >
                    Try a sample chat
                  </button>
                </div>
                <textarea
                  id="chat"
                  value={chat}
                  onChange={(e) => setChat(e.target.value)}
                  maxLength={MAX_CHARS}
                  rows={10}
                  placeholder={"12/08/2026, 10:15 pm - Bilal: Is the 10 marla plot available?\n12/08/2026, 10:16 pm - You: Yes, 1.45 crore…"}
                  className="w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <p className="text-xs text-muted-foreground">
                  {chat.trim()
                    ? `${parsed.messages.length} message${parsed.messages.length === 1 ? "" : "s"} detected`
                    : "WhatsApp → open chat → ⋮ → More → Export chat (without media), then paste the text."}
                  {chat.length > MAX_CHARS * 0.9 && ` · ${chat.length.toLocaleString()} / ${MAX_CHARS.toLocaleString()} characters`}
                </p>
              </div>

              {names.length > 0 && (
                <div className="space-y-2">
                  <Label>Who is the customer?</Label>
                  <div className="flex flex-wrap gap-2">
                    {parsed.participants.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => setCustomerOverride(p.name)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs",
                          p.name === customerName
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:bg-accent",
                        )}
                      >
                        {p.name === customerName ? "👤 " : ""}
                        {p.name} · {p.messageCount}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />
                Save to leads (updates the existing lead if the phone number matches)
              </label>
            </>
          ) : (
            <ExtractionResultView result={result} showJson={showJson} onToggleJson={() => setShowJson((v) => !v)} />
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border p-4">
          {!result ? (
            <>
              <Button type="button" variant="outline" onClick={close}>
                Cancel
              </Button>
              <Button onClick={handleExtract} disabled={loading || !chat.trim() || !customerName}>
                {loading ? "Reading chat…" : save ? "Extract & save" : "Extract (preview)"}
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={reset}>
                Extract another
              </Button>
              <Button onClick={close}>Done</Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={cn("mt-0.5 text-sm", !value && "text-muted-foreground")}>{value ?? "—"}</dd>
    </div>
  );
}

function ExtractionResultView({
  result,
  showJson,
  onToggleJson,
}: {
  result: LeadExtractionResult;
  showJson: boolean;
  onToggleJson: () => void;
}) {
  const { data } = result;
  const style = INTENT_STYLES[data.intent.label];
  const budget = formatBudget(data.budget);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={cn("rounded-full px-3 py-1 font-medium", style.className)}>
          {style.emoji} {style.label} · {data.intent.score}
        </span>
        <span className="text-muted-foreground">
          {result.lead
            ? result.created
              ? "Saved as a new lead"
              : "Updated the existing lead with this phone number"
            : "Preview only, not saved"}
        </span>
      </div>

      <p className="text-sm">{data.intent.reason}</p>
      {data.intent.nextAction && (
        <p className="text-sm">
          <span className="font-medium">Next:</span> {data.intent.nextAction}
        </p>
      )}

      <dl className="grid grid-cols-1 gap-3 rounded-md border border-border p-4 sm:grid-cols-2">
        <Field label="Name" value={data.name} />
        <Field label="Phone" value={data.phone} />
        <Field label="Budget" value={budget ? `${budget}${data.budget?.text ? ` ("${data.budget.text}")` : ""}` : null} />
        <Field label="Requirement" value={data.requirement} />
        <Field label="Location" value={data.location} />
        <Field label="Timeline" value={data.timeline} />
        {data.email && <Field label="Email" value={data.email} />}
      </dl>

      {data.intent.signals.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {data.intent.signals.map((s) => (
            <span key={s} className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              “{s}”
            </span>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {result.source === IntentSource.AI ? "AI" : "Keyword rules"} · {result.model} · {result.messageCount} messages ·
        customer: {result.customerName}
      </p>

      <div>
        <button type="button" onClick={onToggleJson} className="text-xs text-primary hover:underline">
          {showJson ? "Hide JSON" : "View JSON"}
        </button>
        {showJson && (
          <pre className="mt-2 max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs">
            {JSON.stringify(data, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
