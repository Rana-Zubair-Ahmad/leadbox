"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import type {
  WhatsAppConversationSummary,
  WhatsAppIntegrationSummary,
} from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { ConversationsList } from "@/components/whatsapp/conversations-list";
import { ChatPanel } from "@/components/whatsapp/chat-panel";
import { WhatsAppConnectPanel } from "@/components/whatsapp/whatsapp-connect-panel";
import {
  getWhatsAppStatus,
  listConversations,
  simulateInboundMessage,
} from "@/lib/api/whatsapp";
import { usePolling } from "@/hooks/use-polling";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";

/** WhatsApp inbox with conversations and chat. */
export function MessagesInbox() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [status, setStatus] = useState<WhatsAppIntegrationSummary | null>(null);
  const [conversations, setConversations] = useState<WhatsAppConversationSummary[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [simulateForm, setSimulateForm] = useState({
    from: "+923001234567",
    body: "Hi, I'm interested in your services",
    contactName: "Ahmed Khan",
  });
  const [simulating, setSimulating] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      // Conversations only need leads:read — don't fail the whole inbox if
      // integrations:read is missing (Members can still use chat).
      const threads = await listConversations(accessToken);
      setConversations(threads);
      setSelectedLeadId((current) => current ?? threads[0]?.leadId ?? null);

      try {
        const integration = await getWhatsAppStatus(accessToken);
        setStatus(integration);
      } catch {
        setStatus(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load WhatsApp inbox");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  // Incoming messages and automatic replies appear on their own. A missed refresh is retried by the next one.
  usePolling(() => {
    if (!accessToken) return;
    listConversations(accessToken)
      .then((threads) => {
        setConversations(threads);
        setSelectedLeadId((current) => current ?? threads[0]?.leadId ?? null);
      })
      .catch(() => undefined);
  }, 5_000);

  const selectedConversation = conversations.find((c) => c.leadId === selectedLeadId);

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSimulating(true);
    setError(null);
    try {
      await simulateInboundMessage(accessToken, simulateForm);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setSimulating(false);
    }
  };

  if (loading && !status) {
    return <p className="text-sm text-muted-foreground">Loading WhatsApp…</p>;
  }

  return (
    // Bottom space keeps the floating "Ask AI" button off the Send button.
    <div className="space-y-4 pb-16">
      {error && <p className="text-sm text-destructive">{error}</p>}

      <CanAccess permission="integrations:read">
        {status && (
          <CanAccess permission="integrations:write">
            <WhatsAppConnectPanel status={status} onStatusChange={setStatus} />
          </CanAccess>
        )}
      </CanAccess>

      {process.env.NODE_ENV === "development" && status?.connected && (
        <CanAccess permission="integrations:write">
          <div className="rounded-lg border border-dashed border-border p-4">
            <h4 className="text-sm font-medium">Dev: simulate inbound message</h4>
            <form onSubmit={handleSimulate} className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>From phone</Label>
                <Input
                  value={simulateForm.from}
                  onChange={(e) => setSimulateForm({ ...simulateForm, from: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Contact name</Label>
                <Input
                  value={simulateForm.contactName}
                  onChange={(e) =>
                    setSimulateForm({ ...simulateForm, contactName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2 sm:col-span-3">
                <Label>Message</Label>
                <Input
                  value={simulateForm.body}
                  onChange={(e) => setSimulateForm({ ...simulateForm, body: e.target.value })}
                />
              </div>
              <Button type="submit" disabled={simulating} className="sm:col-span-3 w-fit">
                {simulating ? "Simulating…" : "Simulate inbound"}
              </Button>
            </form>
          </div>
        </CanAccess>
      )}

      {/* On mobile, show either the list or the open chat; side by side from md up. */}
      <div className="flex min-h-[520px] overflow-hidden rounded-lg border border-border bg-card">
        <div
          className={cn(
            "w-full border-border md:block md:max-w-sm md:border-r",
            mobileChatOpen && "hidden",
          )}
        >
          <ConversationsList
            conversations={conversations}
            selectedLeadId={selectedLeadId}
            onSelect={(leadId) => {
              setSelectedLeadId(leadId);
              setMobileChatOpen(true);
            }}
          />
        </div>
        <div className={cn("min-w-0 flex-1 flex-col md:flex", mobileChatOpen ? "flex" : "hidden")}>
          <button
            type="button"
            onClick={() => setMobileChatOpen(false)}
            className="flex items-center gap-1 border-b border-border px-4 py-2 text-sm text-muted-foreground hover:text-foreground md:hidden"
          >
            <ChevronLeft className="h-4 w-4" />
            All conversations
          </button>
          <ChatPanel
            leadId={selectedLeadId}
            leadName={selectedConversation?.leadName}
            phone={selectedConversation?.phone}
            details={selectedConversation?.details}
            windowExpiresAt={selectedConversation?.windowExpiresAt}
            connected={status?.connected === true && status.isActive}
            onMessageSent={load}
          />
        </div>
      </div>
    </div>
  );
}
