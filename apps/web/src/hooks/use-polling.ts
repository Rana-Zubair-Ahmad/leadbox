"use client";

import { useEffect, useRef } from "react";

/** Runs the callback on an interval while the tab is visible, and once when the user comes back to it. */
export function usePolling(callback: () => void, intervalMs: number): void {
  const ref = useRef(callback);
  ref.current = callback;
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") ref.current();
    };
    const timer = setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [intervalMs]);
}
