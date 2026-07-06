"use client";

import { useState } from "react";
import type { WhatsAppIntegrationSummary } from "@leadbox/shared";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { connectWhatsApp, disconnectWhatsApp } from "@/lib/api/whatsapp";
import { useAuthStore } from "@/stores/auth-store";

interface WhatsAppConnectPanelProps {
  status: WhatsAppIntegrationSummary;
  onStatusChange: (status: WhatsAppIntegrationSummary) => void;
}

/** Connect or disconnect WhatsApp Business API. */
export function WhatsAppConnectPanel({ status, onStatusChange }: WhatsAppConnectPanelProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [expanded, setExpanded] = useState(!status.connected);
  const [form, setForm] = useState({
    accessToken: "dev",
    phoneNumberId: "dev-phone-id",
    phoneNumber: "+923009876543",
    displayName: "Demo Business",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const next = await connectWhatsApp(accessToken, form);
      onStatusChange(next);
      setExpanded(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect");
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const next = await disconnectWhatsApp(accessToken);
      onStatusChange(next);
      setExpanded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to disconnect");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">WhatsApp Business</h3>
          {status.connected ? (
            <p className="text-sm text-muted-foreground">
              Connected as {status.displayName ?? status.phoneNumber}
              {status.phoneNumber ? ` (${status.phoneNumber})` : ""}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Connect your WhatsApp Business API to sync messages and capture leads.
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {status.connected && (
            <Button type="button" variant="outline" size="sm" onClick={() => setExpanded((v) => !v)}>
              {expanded ? "Hide" : "Settings"}
            </Button>
          )}
          {status.connected && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={handleDisconnect}
            >
              Disconnect
            </Button>
          )}
        </div>
      </div>

      {expanded && (
        <form onSubmit={handleConnect} className="mt-4 grid gap-3 sm:grid-cols-2">
          {error && <p className="text-sm text-destructive sm:col-span-2">{error}</p>}
          <div className="space-y-2 sm:col-span-2">
            <Label>Access token</Label>
            <Input
              value={form.accessToken}
              onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
              placeholder="Meta permanent access token (use dev for local testing)"
            />
          </div>
          <div className="space-y-2">
            <Label>Phone number ID</Label>
            <Input
              value={form.phoneNumberId}
              onChange={(e) => setForm({ ...form, phoneNumberId: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Business phone number</Label>
            <Input
              value={form.phoneNumber}
              onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Display name</Label>
            <Input
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={loading}>
              {loading ? "Connecting…" : status.connected ? "Update connection" : "Connect WhatsApp"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
