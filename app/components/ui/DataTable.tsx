"use client";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

export interface Column<T> {
  key: string; label: string; render: (row: T) => ReactNode; sortValue?: (row: T) => string | number; align?: "right"; className?: string;
}

/** Sortable, paginated table. Searching and filtering are done by the page before rows arrive. */
export function DataTable<T>({ columns, rows, rowKey, pageSize = 8, empty, caption, initialSort, minWidth = 640 }: {
  columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; pageSize?: number; empty: ReactNode; caption: string; initialSort?: { key: string; dir: "asc" | "desc" }; minWidth?: number;
}) {
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(initialSort ?? null);
  const [page, setPage] = useState(0);
  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key);
    if (!col?.sortValue || !sort) return rows;
    const f = col.sortValue;
    return [...rows].sort((a, b) => { const x = f(a), y = f(b); const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y)); return sort.dir === "asc" ? c : -c; });
  }, [rows, sort, columns]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const cur = Math.min(page, pages - 1);
  const slice = sorted.slice(cur * pageSize, cur * pageSize + pageSize);
  if (!rows.length) return <>{empty}</>;
  return (
    <div>
      <div className="overflow-x-auto">
        <table style={{ minWidth }} className="w-full text-left text-[15px]">
          <caption className="sr-only">{caption}</caption>
          <thead className="text-[13px] text-muted">
            <tr>{columns.map((c) => {
              const on = sort?.key === c.key;
              return (
                <th key={c.key} scope="col" aria-sort={on ? (sort!.dir === "asc" ? "ascending" : "descending") : undefined} className={`py-2.5 pr-4 font-medium ${c.align === "right" ? "text-right" : ""} ${c.className ?? ""}`}>
                  {c.sortValue ? (
                    <button type="button" className={`inline-flex items-center gap-1 hover:text-ink ${c.align === "right" ? "flex-row-reverse" : ""}`} onClick={() => { setPage(0); setSort(on && sort!.dir === "asc" ? { key: c.key, dir: "desc" } : { key: c.key, dir: "asc" }); }}>
                      {c.label}{on ? (sort!.dir === "asc" ? <ArrowUp size={13} strokeWidth={2} aria-hidden /> : <ArrowDown size={13} strokeWidth={2} aria-hidden />) : null}
                    </button>) : c.label}
                </th>); })}</tr>
          </thead>
          <tbody>{slice.map((r) => (
            <tr key={rowKey(r)} className="border-t border-line-soft transition-colors hover:bg-surface-2/60">
              {columns.map((c) => <td key={c.key} className={`py-3 pr-4 align-middle ${c.align === "right" ? "num" : ""} ${c.className ?? ""}`}>{c.render(r)}</td>)}
            </tr>))}</tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-between text-[13px] text-muted">
          <span>Showing {cur * pageSize + 1} to {Math.min(sorted.length, (cur + 1) * pageSize)} of {sorted.length}</span>
          <div className="flex items-center gap-1">
            <button className="btn btn-sm !px-2" aria-label="Previous page" disabled={cur === 0} onClick={() => setPage(cur - 1)}><ChevronLeft size={16} strokeWidth={1.75} aria-hidden /></button>
            <span className="px-2 tabular-nums">Page {cur + 1} of {pages}</span>
            <button className="btn btn-sm !px-2" aria-label="Next page" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}><ChevronRight size={16} strokeWidth={1.75} aria-hidden /></button>
          </div>
        </div>)}
    </div>
  );
}
