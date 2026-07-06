import { MessagesInbox } from "@/components/whatsapp/messages-inbox";

/** WhatsApp messages inbox — Milestone 7. */
export default function MessagesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">WhatsApp</h2>
        <p className="mt-2 text-muted-foreground">
          View conversations, reply to leads, and capture new leads from inbound messages.
        </p>
      </div>
      <MessagesInbox />
    </div>
  );
}
