"use client";

import type { WhatsAppConversationSummary } from "@leadbox/shared";
import { cn } from "@/lib/utils";

interface ConversationsListProps {
  conversations: WhatsAppConversationSummary[];
  selectedLeadId: string | null;
  onSelect: (leadId: string) => void;
}

/** Sidebar list of WhatsApp conversation threads. */
export function ConversationsList({
  conversations,
  selectedLeadId,
  onSelect,
}: ConversationsListProps) {
  if (conversations.length === 0) {
    return (
      <p className="p-4 text-sm text-muted-foreground">
        No conversations yet. Incoming WhatsApp messages will appear here.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {conversations.map((conversation) => (
        <li key={conversation.leadId}>
          <button
            type="button"
            onClick={() => onSelect(conversation.leadId)}
            className={cn(
              "flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-muted/50",
              selectedLeadId === conversation.leadId && "bg-muted",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-medium">{conversation.leadName}</span>
              {conversation.unreadCount > 0 && (
                <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                  {conversation.unreadCount}
                </span>
              )}
            </div>
            <span className="truncate text-xs text-muted-foreground">{conversation.phone}</span>
            {conversation.lastMessage && (
              <span className="truncate text-sm text-muted-foreground">
                {conversation.lastDirection === "outbound" ? "You: " : ""}
                {conversation.lastMessage}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
