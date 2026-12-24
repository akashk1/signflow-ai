"use client";

import { useCallback, useEffect, useState } from "react";
import type { DocumentInsights } from "@/lib/types";

/** Loads the AI summary and risk flags (cached server-side per document). */
export function useInsights(endpoint: string, initial?: DocumentInsights, autoLoad = false) {
  const [insights, setInsights] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(endpoint, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not summarize");
      setInsights(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    if (autoLoad && !initial) void load();
  }, [autoLoad, initial, load]);

  return { insights, loading, error, load };
}
