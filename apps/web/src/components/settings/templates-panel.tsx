"use client";

import { useEffect, useState } from "react";
import { TemplateType, type TemplateSummary } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { createTemplate, deleteTemplate, listTemplates } from "@/lib/api/templates";
import { useAuthStore } from "@/stores/auth-store";

/** CRUD panel for WhatsApp/email/SMS message templates. */
export function TemplatesPanel() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [items, setItems] = useState<TemplateSummary[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    type: TemplateType.WHATSAPP,
    body: "Hi {{name}}, thanks for reaching out!",
    subject: "",
  });
  const [error, setError] = useState<string | null>(null);

  const reload = () => {
    if (!accessToken) return;
    listTemplates(accessToken)
      .then((res) => setItems(res.items))
      .catch(() => setItems([]));
  };

  useEffect(() => {
    reload();
  }, [accessToken]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setError(null);
    try {
      await createTemplate(accessToken, {
        name: form.name,
        type: form.type,
        body: form.body,
        subject: form.subject || undefined,
        isApproved: true,
      });
      setShowForm(false);
      setForm({
        name: "",
        type: TemplateType.WHATSAPP,
        body: "Hi {{name}}, thanks for reaching out!",
        subject: "",
      });
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Reusable message templates with {"{{variables}}"}.
        </p>
        <CanAccess permission="templates:write">
          <Button size="sm" onClick={() => setShowForm(true)}>
            New template
          </Button>
        </CanAccess>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-border p-4">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="space-y-2">
            <Label>Name</Label>
            <Input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Type</Label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as TemplateType })}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {Object.values(TemplateType).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          {form.type === TemplateType.EMAIL && (
            <div className="space-y-2">
              <Label>Subject</Label>
              <Input
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              />
            </div>
          )}
          <div className="space-y-2">
            <Label>Body</Label>
            <textarea
              required
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      )}

      <div className="space-y-2">
        {items.map((t) => (
          <div
            key={t.id}
            className="flex items-start justify-between gap-3 rounded-lg border border-border p-4"
          >
            <div>
              <p className="font-medium">
                {t.name}{" "}
                <span className="text-xs capitalize text-muted-foreground">{t.type}</span>
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{t.body}</p>
            </div>
            <CanAccess permission="templates:write">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  if (!accessToken) return;
                  await deleteTemplate(accessToken, t.id);
                  reload();
                }}
              >
                Delete
              </Button>
            </CanAccess>
          </div>
        ))}
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground">No templates yet.</p>
        )}
      </div>
    </div>
  );
}
