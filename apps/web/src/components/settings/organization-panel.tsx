"use client";

import { useEffect, useState } from "react";
import type { OrganizationSummary } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { getOrganization, updateOrganization } from "@/lib/api/organizations";
import { useAuthStore } from "@/stores/auth-store";

/** Organization profile editor — visible with settings:read. */
export function OrganizationPanel() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.user?.permissions.includes("settings:write"));
  const [org, setOrg] = useState<OrganizationSummary | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", website: "", timezone: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getOrganization(accessToken)
      .then((data) => {
        setOrg(data);
        setForm({
          name: data.name,
          phone: data.phone ?? "",
          website: data.website ?? "",
          timezone: data.timezone,
        });
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [accessToken]);

  const handleSave = async () => {
    if (!accessToken) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await updateOrganization(accessToken, {
        name: form.name,
        phone: form.phone || undefined,
        website: form.website || undefined,
        timezone: form.timezone,
      });
      setOrg(updated);
      setMessage("Organization updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <CanAccess permission="settings:read">
      <section className="rounded-lg border border-border bg-card p-6">
        <h3 className="text-lg font-semibold">Organization</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {org ? `Slug: ${org.slug}` : "Manage your company profile"}
        </p>

        {loading && <p className="mt-4 text-sm text-muted-foreground">Loading…</p>}
        {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
        {message && <p className="mt-4 text-sm text-emerald-600">{message}</p>}

        {!loading && org && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="org-name">Company name</Label>
              <Input
                id="org-name"
                value={form.name}
                disabled={!canWrite}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="org-timezone">Timezone</Label>
              <Input
                id="org-timezone"
                value={form.timezone}
                disabled={!canWrite}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="org-phone">Phone</Label>
              <Input
                id="org-phone"
                value={form.phone}
                disabled={!canWrite}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="org-website">Website</Label>
              <Input
                id="org-website"
                value={form.website}
                disabled={!canWrite}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
            </div>
          </div>
        )}

        <CanAccess permission="settings:write">
          <Button className="mt-4" onClick={handleSave} disabled={saving || loading}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </CanAccess>
      </section>
    </CanAccess>
  );
}
