import { Suspense } from "react";
import { AcceptInviteForm } from "@/components/auth/accept-invite-form";

/** Accept team invitation and set password. */
export default function AcceptInvitePage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <AcceptInviteForm />
      </Suspense>
    </div>
  );
}
