"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/** A value kept in the URL (?tab=…), so tabs and selections can be linked to and survive a refresh. */
export function useQueryState(key: string, fallback: string): [string, (v: string | null) => void] {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const value = sp.get(key) ?? fallback;
  const set = useCallback((v: string | null) => {
    const next = new URLSearchParams(sp.toString());
    if (v === null || v === fallback) next.delete(key); else next.set(key, v);
    const q = next.toString();
    router.replace(q ? `${path}?${q}` : path, { scroll: false });
  }, [sp, router, path, key, fallback]);
  return [value, set];
}
