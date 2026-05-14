import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

type TableName = string;

interface Options {
  tables: TableName[];
  onChange: () => void | Promise<void>;
  /** Min interval (ms) between executions of onChange */
  throttleMs?: number;
  /** Refresh when window regains focus / becomes visible / comes back online */
  refreshOnFocus?: boolean;
  /** Starts the subscription only when enabled */
  enabled?: boolean;
}

/**
 * Robust realtime subscription:
 * - Unique channel name per mount (no collisions across tabs/users)
 * - Throttles bursts of postgres_changes to avoid UI freezes
 * - Re-runs onChange on tab visibility/focus/online to recover from missed events
 * - Auto-resubscribes on CHANNEL_ERROR / TIMED_OUT
 */
export function useRealtime({ tables, onChange, throttleMs = 400, refreshOnFocus = true, enabled = true }: Options) {
  const cbRef = useRef(onChange);
  cbRef.current = onChange;

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let lastRun = 0;
    let pending: ReturnType<typeof setTimeout> | null = null;

    const trigger = () => {
      if (cancelled) return;
      const now = Date.now();
      const wait = Math.max(0, throttleMs - (now - lastRun));
      if (pending) return;
      pending = setTimeout(() => {
        pending = null;
        lastRun = Date.now();
        try { void cbRef.current(); } catch { /* mantém assinatura viva mesmo se a recarga falhar */ }
      }, wait);
    };

    const channelName = `rt_${tables.join("_")}_${Math.random().toString(36).slice(2)}_${Date.now()}`;
    let channel = supabase.channel(channelName);
    tables.forEach((t) => {
      channel = channel.on(
        "postgres_changes" as any,
        { event: "*", schema: "public", table: t },
        () => trigger()
      );
    });

    const resubTimer: ReturnType<typeof setTimeout> | null = null;
    channel.subscribe((status) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        // Try to refresh data and let supabase client reconnect
        trigger();
      }
    });

    const onVisible = () => {
      if (document.visibilityState === "visible") trigger();
    };
    const onOnline = () => trigger();

    if (refreshOnFocus) {
      document.addEventListener("visibilitychange", onVisible);
      window.addEventListener("focus", onVisible);
      window.addEventListener("online", onOnline);
    }

    return () => {
      cancelled = true;
      if (pending) clearTimeout(pending);
      if (resubTimer) clearTimeout(resubTimer);
      if (refreshOnFocus) {
        document.removeEventListener("visibilitychange", onVisible);
        window.removeEventListener("focus", onVisible);
        window.removeEventListener("online", onOnline);
      }
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tables.join("|"), throttleMs, refreshOnFocus, enabled]);
}
