"use client";

import { useCallback, useEffect, useState } from "react";
import type { LeadSummary, PipelineBoard } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { LeadCard } from "@/components/leads/lead-card";
import { CreateLeadDialog } from "@/components/leads/create-lead-dialog";
import { ExtractChatDialog } from "@/components/leads/extract-chat-dialog";
import { ConvertLeadDialog } from "@/components/leads/convert-lead-dialog";
import { getPipelineBoard, listPipelines, moveLeadStage } from "@/lib/api/leads";
import { useAuthStore } from "@/stores/auth-store";
import { usePermissions } from "@/hooks/use-permissions";
import { usePolling } from "@/hooks/use-polling";
import { useDataChanged } from "@/hooks/use-data-changed";

/** Hottest leads first (who to call next); unscored leads keep their order at the bottom. */
function sortByIntent(leads: LeadSummary[]): LeadSummary[] {
  return [...leads].sort((a, b) => (b.intent?.score ?? -1) - (a.intent?.score ?? -1));
}

/** Kanban pipeline board for leads. */
export function LeadsBoard() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const { can } = usePermissions();
  const canConvert = can(["leads:write", "customers:write"], "all");
  const [board, setBoard] = useState<PipelineBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showExtract, setShowExtract] = useState(false);
  const [convertingLead, setConvertingLead] = useState<LeadSummary | null>(null);
  const [draggingLead, setDraggingLead] = useState<LeadSummary | null>(null);

  /** quiet: refetch without the loading state, so open dialogs on the board stay mounted. */
  const loadBoard = useCallback(async (quiet = false) => {
    if (!accessToken) return;
    if (!quiet) setLoading(true);
    setError(null);
    try {
      const pipelines = await listPipelines(accessToken);
      const pipeline = pipelines.find((p) => p.isDefault) ?? pipelines[0];
      if (!pipeline) {
        setBoard(null);
        return;
      }
      const data = await getPipelineBoard(accessToken, pipeline.id);
      setBoard(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load board");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  // The AI assistant changed a lead's status: refresh the cards in place.
  useDataChanged(() => {
    void loadBoard(true);
  });

  // New WhatsApp leads appear without a page reload. Not mid-drag, which would move cards under the cursor.
  usePolling(() => {
    if (!draggingLead) void loadBoard(true);
  }, 15_000);

  const handleDrop = async (stageId: string) => {
    if (!accessToken || !draggingLead || draggingLead.stageId === stageId) {
      setDraggingLead(null);
      return;
    }
    try {
      await moveLeadStage(accessToken, draggingLead.id, stageId);
      await loadBoard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to move lead");
    }
    setDraggingLead(null);
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading pipeline…</p>;
  }

  if (error) {
    return <p className="text-sm text-destructive">{error}</p>;
  }

  if (!board) {
    return <p className="text-sm text-muted-foreground">No pipeline found.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">{board.pipeline.name}</h3>
        <CanAccess permission="leads:write">
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setShowExtract(true)}>
              ✨ Extract from chat
            </Button>
            <Button onClick={() => setShowCreate(true)}>New lead</Button>
          </div>
        </CanAccess>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {board.stages.map((stage) => (
          <div
            key={stage.id}
            className="min-w-[280px] flex-shrink-0 rounded-lg border border-border bg-muted/30"
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDrop(stage.id)}
          >
            <div
              className="flex items-center justify-between border-b border-border px-3 py-2"
              style={{ borderTopColor: stage.color, borderTopWidth: 3 }}
            >
              <span className="text-sm font-medium">{stage.name}</span>
              <span className="text-xs text-muted-foreground">{stage.leads.length}</span>
            </div>
            <div className="space-y-2 p-2">
              {sortByIntent(stage.leads).map((lead) => (
                <div
                  key={lead.id}
                  draggable
                  onDragStart={() => setDraggingLead(lead)}
                  onDragEnd={() => setDraggingLead(null)}
                >
                  <LeadCard
                    lead={lead}
                    onIntentChanged={loadBoard}
                    onConvert={
                      !canConvert || lead.convertedCustomerId
                        ? undefined
                        : (l) => setConvertingLead(l)
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {showExtract && (
        <ExtractChatDialog onSaved={loadBoard} onClose={() => setShowExtract(false)} />
      )}

      {showCreate && (
        <CreateLeadDialog onCreated={loadBoard} onClose={() => setShowCreate(false)} />
      )}

      {convertingLead && (
        <CanAccess permission={["leads:write", "customers:write"]} mode="all">
          <ConvertLeadDialog
            lead={convertingLead}
            onConverted={loadBoard}
            onClose={() => setConvertingLead(null)}
          />
        </CanAccess>
      )}
    </div>
  );
}
