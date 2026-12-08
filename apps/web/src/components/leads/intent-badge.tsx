"use client";

import { useState } from "react";
import { IntentLabel, IntentSource, type LeadIntent } from "@leadbox/shared";
import { cn } from "@/lib/utils";
import { scoreLead, updateLeadIntent } from "@/lib/api/leads";
import { useAuthStore } from "@/stores/auth-store";
import { usePermissions } from "@/hooks/use-permissions";

export const INTENT_STYLES: Record<IntentLabel, { label: string; emoji: string; className: string }> = {
  [IntentLabel.HOT]: { label: "Hot", emoji: "🔥", className: "bg-red-500/15 text-red-600 dark:text-red-400" },
  [IntentLabel.WARM]: { label: "Warm", emoji: "🌤", className: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  [IntentLabel.COLD]: { label: "Cold", emoji: "❄️", className: "bg-sky-500/15 text-sky-700 dark:text-sky-400" },
  [IntentLabel.NOT_INTERESTED]: {
    label: "Not interested",
    emoji: "🚫",
    className: "bg-muted text-muted-foreground",
  },
};

const SOURCE_TEXT: Record<IntentSource, string> = {
  [IntentSource.AI]: "AI",
  [IntentSource.RULES]: "Keyword rules",
  [IntentSource.AGENT]: "Set by agent",
};

interface IntentBadgeProps {
  leadId: string;
  intent?: LeadIntent;
  /** Lead has a WhatsApp conversation that can be scored. */
  canScore: boolean;
  onChanged: () => void;
}

/** Interest label for a lead, with the AI's reason, a re-score button and agent correction. */
export function IntentBadge({ leadId, intent, canScore, onChanged }: IntentBadgeProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const { can } = usePermissions();
  const canEdit = can("leads:write");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!intent && !(canScore && canEdit)) return null;

  const run = async (action: () => Promise<unknown>) => {
    if (!accessToken) return;
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  if (!intent) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => run(() => scoreLead(accessToken!, leadId))}
        className="mt-2 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        {busy ? "Scoring…" : "✨ Score interest"}
        {error && <span className="ml-1 text-destructive">{error}</span>}
      </button>
    );
  }

  const style = INTENT_STYLES[intent.label];

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={intent.reason}
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
          style.className,
        )}
      >
        <span aria-hidden="true">{style.emoji}</span>
        {style.label}
        <span className="opacity-70">· {intent.score}</span>
      </button>

      {open && (
        <div className="mt-2 space-y-2 rounded-md border border-border bg-background p-2 text-xs">
          <p>{intent.reason}</p>
          {intent.nextAction && (
            <p>
              <span className="font-medium">Next: </span>
              {intent.nextAction}
            </p>
          )}
          <p className="text-muted-foreground">
            {SOURCE_TEXT[intent.source]}
            {intent.model && intent.source !== IntentSource.AGENT ? ` · ${intent.model}` : ""}
            {intent.correctedFrom ? ` · AI said ${INTENT_STYLES[intent.correctedFrom].label}` : ""}
            {intent.messageCount ? ` · ${intent.messageCount} messages` : ""}
          </p>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor={`intent-${leadId}`}>
                Correct label
              </label>
              <select
                id={`intent-${leadId}`}
                value={intent.label}
                disabled={busy}
                onChange={(e) =>
                  run(() =>
                    updateLeadIntent(accessToken!, leadId, { label: e.target.value as IntentLabel }),
                  )
                }
                className="rounded-md border border-border bg-background px-1.5 py-1"
              >
                {Object.values(IntentLabel).map((value) => (
                  <option key={value} value={value}>
                    {INTENT_STYLES[value].label}
                  </option>
                ))}
              </select>
              {canScore && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => scoreLead(accessToken!, leadId))}
                  className="font-medium text-primary hover:underline disabled:opacity-50"
                >
                  {busy ? "Scoring…" : "Re-score"}
                </button>
              )}
            </div>
          )}
          {error && <p className="text-destructive">{error}</p>}
        </div>
      )}
    </div>
  );
}
