import { DealsBoard } from "@/components/deals/deals-board";

/** Deals page with pipeline Kanban board. */
export default function DealsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Deals</h2>
        <p className="mt-2 text-muted-foreground">
          Track your sales pipeline. Drag deals between stages, mark won or lost.
        </p>
      </div>
      <DealsBoard />
    </div>
  );
}
