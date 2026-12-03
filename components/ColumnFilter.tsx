"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownAZ, ArrowUpZA, ChevronDown, Filter, FilterX } from "lucide-react";

// Bộ lọc cột kiểu AutoFilter của Excel cho bảng DataTable (máy tính): nút ▾ ở tiêu đề cột → sắp xếp, tìm, tick giá trị.
// Lọc ngay trên trình duyệt theo chữ đang hiện trong ô; nhiều cột lọc cùng lúc (AND). Trạng thái giữ theo bảng, tự áp lại khi bảng tải lại.

type State = { filters: Map<number, Set<string>>; sort?: { col: number; dir: 1 | -1 } };
const states = new WeakMap<HTMLTableElement, State>();
const watched = new WeakSet<HTMLTableElement>();
const applying = new WeakSet<HTMLTableElement>();
const EMPTY = "(Trống)";

const stateOf = (t: HTMLTableElement) => {
  let s = states.get(t);
  if (!s) states.set(t, (s = { filters: new Map() }));
  return s;
};
const bodyRows = (t: HTMLTableElement) => [...(t.tBodies[0]?.rows ?? [])].filter((r) => r.cells.length > 1);
const cellText = (r: HTMLTableRowElement, col: number) => (r.cells[col]?.innerText ?? "").replace(/\s+/g, " ").trim() || EMPTY;

// Khóa sắp xếp: ngày dd/mm/yyyy, số kiểu Việt (1.234.567 ₫), còn lại so chữ tiếng Việt
function sortKey(v: string): number | string {
  const d = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (d) return Number(`${d[3]}${d[2].padStart(2, "0")}${d[1].padStart(2, "0")}`);
  if (/^-?[\d.,\s]+(₫|đ|%)?$/.test(v) && /\d/.test(v)) return Number(v.replace(/[^\d,-]/g, "").replace(",", "."));
  return v.toLocaleLowerCase("vi");
}
const compare = (a: string, b: string) => {
  const x = sortKey(a), y = sortKey(b);
  if (a === EMPTY) return 1;
  if (b === EMPTY) return -1;
  return typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "vi");
};

function apply(t: HTMLTableElement) {
  const s = stateOf(t);
  applying.add(t);
  const rows = bodyRows(t);
  for (const r of rows) {
    const ok = [...s.filters].every(([col, set]) => set.has(cellText(r, col)));
    r.style.display = ok ? "" : "none";
  }
  if (s.sort) {
    const { col, dir } = s.sort;
    const body = t.tBodies[0];
    rows.slice().sort((a, b) => dir * compare(cellText(a, col), cellText(b, col))).forEach((r) => body.appendChild(r));
  }
  queueMicrotask(() => applying.delete(t));
  t.dispatchEvent(new Event("colfilter"));
}

// Áp lại khi React vẽ lại dòng (router.refresh, tìm kiếm…)
function watch(t: HTMLTableElement) {
  if (watched.has(t) || !t.tBodies[0]) return;
  watched.add(t);
  new MutationObserver(() => { if (!applying.has(t) && states.get(t)) apply(t); }).observe(t.tBodies[0], { childList: true });
}

export function ColumnFilter({ col, title }: { col: number; title: string }) {
  const btn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [, bump] = useState(0);
  const table = () => btn.current?.closest("table") ?? null;

  useEffect(() => {
    const t = table();
    if (!t) return;
    watch(t);
    const on = () => bump((n) => n + 1);
    t.addEventListener("colfilter", on);
    return () => t.removeEventListener("colfilter", on);
  }, []);

  const t = btn.current?.closest("table");
  const s = t ? states.get(t) : undefined;
  const active = !!s?.filters.has(col);
  const sorted = s?.sort?.col === col ? s.sort.dir : 0;

  return (
    <>
      <button ref={btn} type="button" onClick={() => setOpen((o) => !o)} title={`Lọc cột ${title}`} aria-label={`Lọc cột ${title}`}
        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border align-middle ${active || sorted ? "border-primary bg-primary text-white" : "border-line bg-white text-muted hover:border-primary hover:text-primary dark:bg-transparent"}`}>
        {active ? <Filter className="h-3 w-3" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {open && t && <Popup table={t} col={col} anchor={btn.current!} onClose={() => setOpen(false)} />}
    </>
  );
}

function Popup({ table, col, anchor, onClose }: { table: HTMLTableElement; col: number; anchor: HTMLElement; onClose: () => void }) {
  const s = stateOf(table);
  // Giá trị lấy từ các dòng đang qua bộ lọc của các cột KHÁC (giống Excel)
  const counts = new Map<string, number>();
  for (const r of bodyRows(table)) {
    if (![...s.filters].every(([c, set]) => c === col || set.has(cellText(r, c)))) continue;
    const v = cellText(r, col);
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const values = [...counts.keys()].sort(compare);
  const [picked, setPicked] = useState(() => new Set(s.filters.get(col) ?? values));
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const shown = q ? values.filter((v) => v.toLocaleLowerCase("vi").includes(q.toLocaleLowerCase("vi"))) : values;
  const allOn = shown.every((v) => picked.has(v));

  const rect = anchor.getBoundingClientRect();
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - 288));

  useEffect(() => {
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node) && e.target !== anchor && !anchor.contains(e.target as Node)) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    const scroll = (e: Event) => { if (!box.current?.contains(e.target as Node)) onClose(); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll, true);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); window.removeEventListener("scroll", scroll, true); };
  }, [anchor, onClose]);

  const done = () => { apply(table); onClose(); };
  const sort = (dir: 1 | -1) => { s.sort = { col, dir }; done(); };
  const ok = () => {
    // Đang tìm: chỉ giữ giá trị khớp ô tìm (như Excel)
    const keep = new Set([...picked].filter((v) => !q || shown.includes(v)));
    if (keep.size === values.length) s.filters.delete(col); else s.filters.set(col, keep);
    done();
  };
  const clear = () => { s.filters.delete(col); if (s.sort?.col === col) s.sort = undefined; done(); };
  const item = "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-soft";

  return createPortal(
    <div ref={box} style={{ position: "fixed", top: rect.bottom + 4, left, zIndex: 70 }}
      className="w-[280px] rounded-md border border-line bg-white p-2 text-[13px] font-normal text-fg shadow-lg dark:bg-slate-900">
      <button type="button" className={item} onClick={() => sort(1)}><ArrowDownAZ className="h-4 w-4 text-muted" />Sắp xếp A → Z (nhỏ → lớn)</button>
      <button type="button" className={item} onClick={() => sort(-1)}><ArrowUpZA className="h-4 w-4 text-muted" />Sắp xếp Z → A (lớn → nhỏ)</button>
      <button type="button" className={`${item} disabled:opacity-40`} disabled={!s.filters.has(col) && s.sort?.col !== col} onClick={clear}><FilterX className="h-4 w-4 text-muted" />Xóa lọc cột này</button>
      <div className="my-1.5 border-t border-line" />
      <input autoFocus className="input h-8 text-[13px]" placeholder="Tìm" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-1.5 max-h-60 overflow-y-auto rounded border border-line py-1">
        <label className="flex items-center gap-2 px-2 py-1 font-medium">
          <input type="checkbox" checked={allOn} onChange={() => setPicked((p) => { const n = new Set(p); shown.forEach((v) => (allOn ? n.delete(v) : n.add(v))); return n; })} />
          (Chọn tất cả)
        </label>
        {shown.slice(0, 1000).map((v) => (
          <label key={v} className="flex items-center gap-2 px-2 py-1 hover:bg-soft">
            <input type="checkbox" checked={picked.has(v)} onChange={() => setPicked((p) => { const n = new Set(p); if (n.has(v)) n.delete(v); else n.add(v); return n; })} />
            <span className="min-w-0 flex-1 break-words">{v}</span><span className="text-xs text-subtle">{counts.get(v)}</span>
          </label>
        ))}
        {!shown.length && <p className="px-2 py-1 text-muted">Không có giá trị phù hợp</p>}
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className="btn-primary h-8 px-4" disabled={!picked.size} onClick={ok}>OK</button>
        <button type="button" className="btn-outline h-8 px-4" onClick={onClose}>Hủy</button>
      </div>
    </div>,
    document.body,
  );
}
