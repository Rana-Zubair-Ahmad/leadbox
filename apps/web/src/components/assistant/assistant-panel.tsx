"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, RotateCcw, SendHorizontal, Sparkles, X, XCircle } from "lucide-react";
import type { AssistantAction, AssistantChatMessage, AssistantStatus } from "@leadbox/shared";
import { Button } from "@/components/ui/button";
import { announceDataChanged } from "@/hooks/use-data-changed";
import { usePermissions } from "@/hooks/use-permissions";
import { getAssistantStatus, sendAssistantMessage } from "@/lib/api/assistant";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

interface ChatEntry extends AssistantChatMessage {
  actions?: AssistantAction[];
  /** Error bubbles are shown but never sent back to the model. */
  error?: boolean;
}

const SUGGESTIONS = [
  "Show my hot leads",
  "Who are the new leads this week?",
  "Mark Bilal as contacted",
  "Remind me to call Bilal tomorrow at 11am",
];

/** Renders **bold** and keeps line breaks; everything else is plain text. */
function ReplyText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function ActionList({ actions }: { actions: AssistantAction[] }) {
  // Searches are plumbing; show only changes and refusals.
  const shown = actions.filter((a) => a.tool !== "search_leads" || !a.ok);
  if (shown.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1">
      {shown.map((a, i) => (
        <li
          key={i}
          className={cn(
            "flex items-start gap-1.5 rounded-md px-2 py-1 text-xs",
            a.ok
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "bg-amber-500/10 text-amber-700 dark:text-amber-300",
          )}
        >
          {a.ok ? <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0" /> : <XCircle className="mt-px h-3.5 w-3.5 shrink-0" />}
          <span>{a.summary}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Floating AI assistant. Ask in plain language ("mark Bilal as contacted", "remind me to call him
 * tomorrow") and Claude uses LeadBox tools to search leads, change status and create follow-up tasks.
 */
export function AssistantPanel() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const { can } = usePermissions();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open || status || !accessToken) return;
    getAssistantStatus(accessToken)
      .then(setStatus)
      .catch(() => setStatus({ enabled: false }));
  }, [open, status, accessToken]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [entries, sending]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!can("leads:read")) return null;

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || sending || !accessToken) return;
    const next: ChatEntry[] = [...entries, { role: "user", content }];
    setEntries(next);
    setInput("");
    setSending(true);
    try {
      const history = next.filter((e) => !e.error).map(({ role, content: c }) => ({ role, content: c }));
      const res = await sendAssistantMessage(accessToken, {
        messages: history,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      setEntries((prev) => [...prev, { role: "assistant", content: res.reply, actions: res.actions }]);
      if (res.changedData) announceDataChanged();
    } catch (err) {
      setEntries((prev) => [
        ...prev,
        { role: "assistant", content: err instanceof Error ? err.message : "Something went wrong", error: true },
      ]);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const disabled = status?.enabled === false;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Sparkles className="h-4 w-4" />
          Ask AI
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="AI assistant"
          className="fixed inset-0 z-50 flex flex-col bg-background sm:inset-auto sm:bottom-4 sm:right-4 sm:h-[min(600px,calc(100vh-2rem))] sm:w-[400px] sm:rounded-xl sm:border sm:border-border sm:shadow-2xl"
        >
          <header className="flex items-center gap-2 border-b border-border px-4 py-3">
            <Sparkles className="h-4 w-4 text-primary" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold">LeadBox assistant</h2>
              <p className="truncate text-xs text-muted-foreground">
                Finds leads, updates status, schedules follow-ups
              </p>
            </div>
            {entries.length > 0 && (
              <button
                type="button"
                onClick={() => setEntries([])}
                aria-label="New chat"
                title="New chat"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {disabled && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                <p className="font-medium">The assistant isn&apos;t set up yet.</p>
                <p className="mt-1 text-muted-foreground">
                  It needs Claude credentials on the API server: set <code>ANTHROPIC_API_KEY</code> in{" "}
                  the root <code>.env</code> (or run <code>ant auth login</code> and set{" "}
                  <code>AI_INTENT_PROVIDER=anthropic</code>), then restart the API.
                </p>
              </div>
            )}

            {entries.length === 0 && !disabled && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Ask in English, Urdu or Roman Urdu. I can search your leads, change a lead&apos;s status and create
                  follow-up tasks for you.
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-full border border-border px-3 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {entries.map((entry, i) => (
              <div key={i} className={cn("flex", entry.role === "user" ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm",
                    entry.role === "user" && "rounded-br-sm bg-primary text-primary-foreground",
                    entry.role === "assistant" && !entry.error && "rounded-bl-sm bg-muted",
                    entry.error && "rounded-bl-sm border border-destructive/40 bg-destructive/10 text-destructive",
                  )}
                >
                  {entry.role === "assistant" ? <ReplyText text={entry.content} /> : entry.content}
                  {entry.actions && <ActionList actions={entry.actions} />}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Working on it…
              </div>
            )}
          </div>

          <form
            className="flex items-end gap-2 border-t border-border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              rows={1}
              maxLength={4000}
              disabled={disabled}
              placeholder={disabled ? "Assistant not configured" : "e.g. Mark Bilal as contacted"}
              aria-label="Message the assistant"
              className="max-h-32 min-h-10 flex-1 resize-none rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            />
            <Button type="submit" size="sm" disabled={disabled || sending || !input.trim()} aria-label="Send">
              <SendHorizontal className="h-4 w-4" />
            </Button>
          </form>
        </section>
      )}
    </>
  );
}
