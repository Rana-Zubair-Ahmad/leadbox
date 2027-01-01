"use client";

import { useEffect, useRef, useState } from "react";
import type { SendWhatsAppMessagePayload, WhatsAppMessageSummary } from "@leadbox/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TemplateSender } from "@/components/whatsapp/template-sender";
import { usePolling } from "@/hooks/use-polling";
import { listMessages, sendWhatsAppMessage } from "@/lib/api/whatsapp";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";

interface ChatPanelProps {
  leadId: string | null;
  leadName?: string;
  phone?: string;
  /** What the AI read from the chat (requirement, location…). */
  details?: Array<{ label: string; value: string }>;
  /** Free-form messages are allowed until this time. */
  windowExpiresAt?: string;
  connected: boolean;
  onMessageSent: () => void;
}

/** Chat thread for a single lead conversation. */
export function ChatPanel({
  leadId,
  leadName,
  phone,
  details,
  windowExpiresAt,
  connected,
  onMessageSent,
}: ChatPanelProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [messages, setMessages] = useState<WhatsAppMessageSummary[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accessToken || !leadId) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    listMessages(accessToken, leadId)
      .then((data) => {
        if (!cancelled) setMessages(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load messages");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, leadId]);

  const currentLead = useRef(leadId);
  currentLead.current = leadId;
  usePolling(() => {
    if (!accessToken || !leadId || sending) return;
    listMessages(accessToken, leadId)
      .then((data) => {
        // Ignore an answer for a chat the user has already left.
        if (currentLead.current === leadId) setMessages(data);
      })
      .catch(() => undefined);
  }, 5_000);

  // Only when a message is added, so a refresh does not pull the user down while reading back.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [leadId, messages.length]);

  const windowOpen = Boolean(windowExpiresAt && new Date(windowExpiresAt).getTime() > Date.now());

  const send = async (payload: Omit<SendWhatsAppMessagePayload, "leadId">): Promise<boolean> => {
    if (!accessToken || !leadId || sending) return false;
    setSending(true);
    setError(null);
    try {
      const message = await sendWhatsAppMessage(accessToken, { leadId, ...payload });
      setMessages((prev) => [...prev, message]);
      onMessageSent();
      return message.status !== "failed";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
      return false;
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.trim() && (await send({ body: draft.trim() }))) setDraft("");
  };

  if (!leadId) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
        Select a conversation to view messages.
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-border px-4 py-3">
        <h3 className="font-semibold">{leadName}</h3>
        {phone && <p className="text-xs text-muted-foreground">{phone}</p>}
        {details && details.length > 0 && (
          <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {details.map((detail) => (
              <div key={detail.label} className="flex gap-1">
                <dt className="text-muted-foreground">{detail.label}:</dt>
                <dd>{detail.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {loading && <p className="text-sm text-muted-foreground">Loading messages…</p>}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "max-w-[80%] rounded-lg px-3 py-2 text-sm",
              message.direction === "outbound"
                ? "ml-auto bg-primary text-primary-foreground"
                : "bg-muted",
            )}
          >
            <p className="whitespace-pre-wrap break-words">{message.body}</p>
            <p
              className={cn(
                "mt-1 text-[10px] opacity-70",
                message.direction === "outbound" ? "text-right" : "text-left",
              )}
            >
              {new Date(message.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
              {message.automatic && " · AI"}
              {message.direction === "outbound" && ` · ${message.status}`}
            </p>
            {message.status === "failed" && (
              <p className="mt-1 text-xs">
                Not delivered{message.errorCode ? ` (${message.errorCode})` : ""}
                {message.errorMessage ? `: ${message.errorMessage}` : ""}
              </p>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {connected && !windowOpen ? (
        <TemplateSender key={leadId} sending={sending} onSend={send} />
      ) : (
        <form onSubmit={handleSend} className="flex gap-2 border-t border-border p-4">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={connected ? "Type a message…" : "Connect WhatsApp to send messages"}
          disabled={!connected || sending}
          className="flex-1"
        />
        <Button type="submit" disabled={!connected || sending || !draft.trim()}>
          {sending ? "Sending…" : "Send"}
        </Button>
      </form>
      )}
    </div>
  );
}
