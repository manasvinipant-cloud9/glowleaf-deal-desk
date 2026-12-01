"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { readPrefs } from "./prefs";
import { DEFAULT_SCOPE, type Scope } from "./metrics";

const Ctx = createContext<{ scope: Scope; setScope: (s: Partial<Scope>) => void }>({ scope: DEFAULT_SCOPE, setScope: () => {} });
export const useScope = () => useContext(Ctx);
const KEY = "glowleaf-scope";

/** Date range and campaign scope shared by Overview, Campaigns and Reports. Kept in sessionStorage only. */
export function FilterProvider({ children }: { children: ReactNode }) {
  const [scope, set] = useState<Scope>(DEFAULT_SCOPE);
  useEffect(() => { try { const v = sessionStorage.getItem(KEY); if (v) set({ ...DEFAULT_SCOPE, ...JSON.parse(v) }); else set({ ...DEFAULT_SCOPE, range: readPrefs().defaultRange }); } catch { /* unavailable */ } }, []);
  const value = useMemo(() => ({
    scope,
    setScope: (p: Partial<Scope>) => set((s) => { const n = { ...s, ...p }; try { sessionStorage.setItem(KEY, JSON.stringify(n)); } catch { /* ignore */ } return n; }),
  }), [scope]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
