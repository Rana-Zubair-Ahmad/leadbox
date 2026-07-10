"use client";

import { useCallback, useEffect, useState } from "react";
import type { DealBoard, DealSummary } from "@leadbox/shared";
import { DealStatus } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { DealCard } from "@/components/deals/deal-card";
import { CreateDealDialog } from "@/components/deals/create-deal-dialog";
import { LoseDealDialog } from "@/components/deals/lose-deal-dialog";
import { loadDefaultDealBoard, markDealWon, moveDealStage } from "@/lib/api/deals";
import { useAuthStore } from "@/stores/auth-store";

/** Kanban pipeline board for deals. */
export function DealsBoard() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [board, setBoard] = useState<DealBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [losingDeal, setLosingDeal] = useState<DealSummary | null>(null);
  const [draggingDeal, setDraggingDeal] = useState<DealSummary | null>(null);

  const loadBoard = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const data = await loadDefaultDealBoard(accessToken);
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

  const handleDrop = async (stageId: string) => {
    if (!accessToken || !draggingDeal || draggingDeal.stageId === stageId) {
      setDraggingDeal(null);
      return;
    }
    if (draggingDeal.status !== DealStatus.OPEN) {
      setDraggingDeal(null);
      return;
    }
    try {
      await moveDealStage(accessToken, draggingDeal.id, stageId);
      await loadBoard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to move deal");
    }
    setDraggingDeal(null);
  };

  const handleWin = async (deal: DealSummary) => {
    if (!accessToken) return;
    try {
      await markDealWon(accessToken, deal.id);
      await loadBoard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark deal won");
    }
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
        <CanAccess permission="deals:write">
          <Button onClick={() => setShowCreate(true)}>New deal</Button>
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
              <span className="text-xs text-muted-foreground">{stage.deals.length}</span>
            </div>
            <div className="space-y-2 p-2">
              {stage.deals.map((deal) => (
                <div
                  key={deal.id}
                  draggable={deal.status === DealStatus.OPEN}
                  onDragStart={() => deal.status === DealStatus.OPEN && setDraggingDeal(deal)}
                  onDragEnd={() => setDraggingDeal(null)}
                >
                  <CanAccess
                    permission="deals:write"
                    fallback={<DealCard deal={deal} />}
                  >
                    <DealCard
                      deal={deal}
                      onWin={deal.status === DealStatus.OPEN ? handleWin : undefined}
                      onLose={deal.status === DealStatus.OPEN ? setLosingDeal : undefined}
                    />
                  </CanAccess>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {showCreate && (
        <CreateDealDialog onCreated={loadBoard} onClose={() => setShowCreate(false)} />
      )}

      {losingDeal && (
        <LoseDealDialog
          deal={losingDeal}
          onClosed={loadBoard}
          onClose={() => setLosingDeal(null)}
        />
      )}
    </div>
  );
}
