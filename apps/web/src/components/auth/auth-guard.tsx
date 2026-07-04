"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";

/** Redirects unauthenticated users to login. Used in dashboard layout. */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { accessToken, expiresAt, refresh, clearSession } = useAuthStore();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    async function checkAuth() {
      if (accessToken && expiresAt && expiresAt > Date.now()) {
        setReady(true);
        return;
      }

      const ok = await refresh();
      if (!ok) {
        clearSession();
        router.replace("/login");
        return;
      }

      setReady(true);
    }

    checkAuth();
  }, [accessToken, expiresAt, refresh, clearSession, router]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Checking authentication…
      </div>
    );
  }

  return <>{children}</>;
}
