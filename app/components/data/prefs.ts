"use client";
import { useCallback, useEffect, useState } from "react";
import type { NotifType } from "./derive";

export interface Prefs {
  workspaceName: string; defaultRange: "today" | "7d" | "30d"; defaultMode: "close_fast" | "save_money"; managerEmail: string; creatorsRequired: string;
  notif: Record<NotifType, boolean>;
}
export const DEFAULT_PREFS: Prefs = {
  workspaceName: "Glowleaf workspace", defaultRange: "30d", defaultMode: "close_fast", managerEmail: "", creatorsRequired: "",
  notif: { reply: true, confirmed: true, negotiated: true, escalation: true, failure: true, complete: true, deadline: true },
};
const KEY = "glowleaf-prefs";
const EVT = "glowleaf-prefs-changed";

export function readPrefs(): Prefs {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return { ...DEFAULT_PREFS, ...v, notif: { ...DEFAULT_PREFS.notif, ...(v.notif ?? {}) } }; } catch { return DEFAULT_PREFS; }
}

/** Preferences kept only in this browser. Nothing here is sent to the server. */
export function usePrefs(): [Prefs, (p: Partial<Prefs>) => void, boolean] {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setPrefs(readPrefs()); setReady(true);
    const on = () => setPrefs(readPrefs());
    window.addEventListener(EVT, on); window.addEventListener("storage", on);
    return () => { window.removeEventListener(EVT, on); window.removeEventListener("storage", on); };
  }, []);
  const update = useCallback((p: Partial<Prefs>) => {
    const next = { ...readPrefs(), ...p };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    setPrefs(next); window.dispatchEvent(new Event(EVT));
  }, []);
  return [prefs, update, ready];
}
