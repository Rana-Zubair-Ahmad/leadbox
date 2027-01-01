"use client";

import { useEffect, useState } from "react";
import { TemplateType, type SendWhatsAppMessagePayload, type TemplateSummary } from "@leadbox/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listTemplates } from "@/lib/api/templates";
import { useAuthStore } from "@/stores/auth-store";

interface TemplateSenderProps {
  sending: boolean;
  onSend: (payload: Omit<SendWhatsAppMessagePayload, "leadId">) => Promise<boolean>;
}

/** Shown when the 24-hour window is closed: WhatsApp then only accepts approved templates. */
export function TemplateSender({ sending, onSend }: TemplateSenderProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [variables, setVariables] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!accessToken) return;
    listTemplates(accessToken, { type: TemplateType.WHATSAPP })
      .then((res) => setTemplates(res.items.filter((t) => t.isApproved)))
      .catch(() => setTemplates([]));
  }, [accessToken]);

  const selected = templates.find((t) => t.id === templateId);
  const ready = selected?.variables.every((name) => variables[name]?.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !ready) return;
    if (await onSend({ templateId: selected.id, variables })) {
      setTemplateId("");
      setVariables({});
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2 border-t border-border p-4">
      <p className="text-xs text-muted-foreground">
        More than 24 hours have passed since this customer&apos;s last message, so WhatsApp only allows an approved
        template.
        {templates.length === 0 && " Add one under Settings → Templates, with the same name as in WhatsApp Manager."}
      </p>
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Template"
          value={templateId}
          onChange={(e) => {
            setTemplateId(e.target.value);
            setVariables({});
          }}
          disabled={templates.length === 0 || sending}
          className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">Choose a template…</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <Button type="submit" disabled={!ready || sending}>
          {sending ? "Sending…" : "Send template"}
        </Button>
      </div>
      {selected && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{selected.body}</p>}
      {selected?.variables.map((name) => (
        <Input
          key={name}
          aria-label={name}
          placeholder={name}
          value={variables[name] ?? ""}
          onChange={(e) => setVariables({ ...variables, [name]: e.target.value })}
        />
      ))}
    </form>
  );
}
