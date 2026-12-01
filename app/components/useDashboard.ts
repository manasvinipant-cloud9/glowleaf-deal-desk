"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getJson } from "./format";

export type Dash = any;
/** Polls /api/dashboard. Pass a batch id, or null to follow the latest batch. */
export function useDashboard(batchId: string | null, everyMs = 3000) {
  const [data, setData] = useState<Dash | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetchedAt = useRef(Date.now());
  const load = useCallback(async () => {
    try {
      const { status, body } = await getJson(`/api/dashboard${batchId ? `?batch_id=${batchId}` : ""}`);
      if (status === 200 && body?.ok) { setData(body); setError(null); fetchedAt.current = Date.now(); }
      else setError(body?.errors?.[0]?.message ?? "Could not load the dashboard.");
    } catch { setError("Could not reach the server."); }
    setLoading(false);
  }, [batchId]);
  useEffect(() => { load(); const t = setInterval(load, everyMs); return () => clearInterval(t); }, [load, everyMs]);
  return { data, loading, error, reload: load, fetchedAt };
}
