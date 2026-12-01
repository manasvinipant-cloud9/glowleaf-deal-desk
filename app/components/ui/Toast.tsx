"use client";
import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

type Kind = "success" | "error" | "info";
interface T { id: number; kind: Kind; text: string }
const Ctx = createContext<{ toast: (text: string, kind?: Kind) => void }>({ toast: () => {} });
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const toast = useCallback((text: string, kind: Kind = "success") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-3), { id, kind, text }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
  }, []);
  const value = useMemo(() => ({ toast }), [toast]);
  const Icon = { success: CheckCircle2, error: TriangleAlert, info: Info };
  return (
    <Ctx.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(92vw,360px)] flex-col gap-2">
        {items.map((t) => { const I = Icon[t.kind]; return (
          <div key={t.id} role="status" className="glass pop-in pointer-events-auto flex items-start gap-3 rounded-[12px] px-3.5 py-3">
            <I size={18} strokeWidth={1.75} aria-hidden className={t.kind === "error" ? "text-[var(--danger)]" : t.kind === "info" ? "text-[var(--info)]" : "text-[var(--success)]"} />
            <p className="flex-1 text-[15px]">{t.text}</p>
            <button aria-label="Dismiss" className="text-muted hover:text-ink" onClick={() => setItems((x) => x.filter((i) => i.id !== t.id))}><X size={16} strokeWidth={1.75} /></button>
          </div>); })}
      </div>
    </Ctx.Provider>
  );
}
