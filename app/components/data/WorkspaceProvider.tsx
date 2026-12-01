"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { BatchRow, Detail } from "./derive";

interface Workspace { batches: BatchRow[]; details: Detail[]; loading: boolean; error: string | null; refresh: () => Promise<void>; updatedAt: number }
const Ctx = createContext<Workspace>({ batches: [], details: [], loading: true, error: null, refresh: async () => {}, updatedAt: 0 });
export const useWorkspace = () => useContext(Ctx);

const MAX_DETAILS = 20;

/**
 * One shared, read-only view of the workspace. It only calls the existing GET endpoints
 * (/api/batches and /api/batches/:id), so the backend, database and email logic are untouched.
 */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Workspace>({ batches: [], details: [], loading: true, error: null, refresh: async () => {}, updatedAt: 0 });
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await fetch("/api/batches", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok || !j?.ok) throw new Error(j?.errors?.[0]?.message ?? "Could not load campaigns.");
      const batches: BatchRow[] = j.batches;
      const details = (await Promise.all(batches.slice(0, MAX_DETAILS).map(async (b) => {
        const rr = await fetch(`/api/batches/${b.id}?include=messages,decisions`, { cache: "no-store" });
        const jj = await rr.json();
        return rr.ok && jj?.ok ? ({ batch: jj.batch, invites: jj.invites, messages: jj.messages ?? [], decisions: jj.decisions ?? [] } as Detail) : null;
      }))).filter(Boolean) as Detail[];
      setState((s) => ({ ...s, batches, details, loading: false, error: null, updatedAt: Date.now() }));
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: (e as Error).message || "Could not reach the server." }));
    } finally { busy.current = false; }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 6000);
    const vis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [load]);

  const value = useMemo(() => ({ ...state, refresh: load }), [state, load]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
