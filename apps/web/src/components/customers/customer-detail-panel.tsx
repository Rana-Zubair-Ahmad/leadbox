"use client";

import { useCallback, useEffect, useState } from "react";
import type { ContactSummary, CustomerSummary } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { createCustomerContact, listCustomerContacts } from "@/lib/api/customers";
import { useAuthStore } from "@/stores/auth-store";

interface CustomerDetailPanelProps {
  customer: CustomerSummary | null;
  onUpdated: () => void;
}

/** Customer detail with contacts list and add-contact form. */
export function CustomerDetailPanel({ customer, onUpdated }: CustomerDetailPanelProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [contacts, setContacts] = useState<ContactSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadContacts = useCallback(async () => {
    if (!accessToken || !customer) return;
    setLoading(true);
    try {
      const data = await listCustomerContacts(accessToken, customer.id);
      setContacts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contacts");
    } finally {
      setLoading(false);
    }
  }, [accessToken, customer]);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !customer || !form.firstName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await createCustomerContact(accessToken, customer.id, {
        firstName: form.firstName,
        lastName: form.lastName || undefined,
        email: form.email || undefined,
        phone: form.phone || undefined,
      });
      setForm({ firstName: "", lastName: "", email: "", phone: "" });
      await loadContacts();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add contact");
    } finally {
      setSaving(false);
    }
  };

  if (!customer) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
        Select a customer to view details.
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-y-auto p-6">
      <div className="space-y-1">
        <h3 className="text-xl font-semibold">{customer.name}</h3>
        {customer.email && <p className="text-sm text-muted-foreground">{customer.email}</p>}
        {customer.phone && <p className="text-sm text-muted-foreground">{customer.phone}</p>}
        {customer.industry && <p className="text-sm text-muted-foreground">{customer.industry}</p>}
        <p className="text-sm font-medium">
          Lifetime value: {customer.currency} {customer.lifetimeValue.toLocaleString()}
        </p>
      </div>

      <div className="mt-8">
        <h4 className="font-medium">Contacts ({contacts.length})</h4>
        {loading && <p className="mt-2 text-sm text-muted-foreground">Loading…</p>}
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
        <ul className="mt-3 space-y-2">
          {contacts.map((contact) => (
            <li key={contact.id} className="rounded-md border border-border p-3 text-sm">
              <p className="font-medium">
                {[contact.firstName, contact.lastName].filter(Boolean).join(" ")}
                {contact.isPrimary && (
                  <span className="ml-2 text-xs text-primary">Primary</span>
                )}
              </p>
              {contact.email && <p className="text-muted-foreground">{contact.email}</p>}
              {contact.phone && <p className="text-muted-foreground">{contact.phone}</p>}
              {contact.title && <p className="text-muted-foreground">{contact.title}</p>}
            </li>
          ))}
        </ul>

        <CanAccess permission="customers:write">
          <form onSubmit={handleAddContact} className="mt-4 space-y-3 rounded-lg border border-dashed border-border p-4">
            <p className="text-sm font-medium">Add contact</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>First name *</Label>
                <Input
                  required
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Last name</Label>
                <Input
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Adding…" : "Add contact"}
            </Button>
          </form>
        </CanAccess>
      </div>
    </div>
  );
}
