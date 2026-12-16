"use client";

import { useEffect, useRef } from "react";

/** Fired on window when something outside a page (e.g. the AI assistant) changed leads or tasks. */
export const DATA_CHANGED_EVENT = "leadbox:data-changed";

export function announceDataChanged(): void {
  window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
}

/** Runs the callback whenever announceDataChanged() is called. */
export function useDataChanged(callback: () => void): void {
  const ref = useRef(callback);
  ref.current = callback;
  useEffect(() => {
    const handler = () => ref.current();
    window.addEventListener(DATA_CHANGED_EVENT, handler);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, handler);
  }, []);
}
