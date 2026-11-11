"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Plus, RotateCcw, Save, X } from "lucide-react";
import { toast } from "@/components/Toaster";
import { fmtVND } from "@/lib/sales";
import { stockReasons as reasons } from "@/lib/stock-labels";
import { createStockDoc } from "../actions";

type Item = { id: string; code: string; name: string; unit: string; qty: number; cost: number; price: number };
type Opt = { id: string; name: string; code?: string; contact?: string | null };
type Line = { key: number; text: string; item_id: string; quantity: string; unit_price: string };
type Kind = "in" | "out";

const label = (it: Item) => `${it.code} · ${it.name}`;
const num = (s: string) => Number(s.replace(/\./g, "").replace(",", ".")) || 0;
let seq = 0;
const blank = (): Line => ({ key: ++seq, text: "", item_id: "", quantity: "", unit_price: "" });

// Phiếu nhập kho (01-VT) / xuất kho (02-VT): gõ mã hoặc tên hàng, hiện tồn hiện có, kiểm đủ tồn trước khi lưu
export function StockForm({ items, suppliers, customers, today, initKind, initSupplier, initLines }: {
  items: Item[]; suppliers: Opt[]; customers: Opt[]; today: string; initKind: Kind; initSupplier?: string; initLines?: { item_id: string; quantity: number }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const byLabel = useMemo(() => new Map(items.map((i) => [label(i).toLowerCase(), i])), [items]);
  const byCode = useMemo(() => new Map(items.map((i) => [i.code.toLowerCase(), i])), [items]);
  const priceFor = (it: Item, k: Kind) => String(Math.round(k === "in" ? it.cost || it.price : it.cost));

  const fromInit = (k: Kind) => {
    const lines = (initLines ?? []).flatMap((l) => {
      const it = byId.get(l.item_id);
      return it ? [{ key: ++seq, text: label(it), item_id: it.id, quantity: String(l.quantity), unit_price: priceFor(it, k) }] : [];
    });
    return lines.length ? lines : [blank(), blank()];
  };
  const [kind, setKind] = useState<Kind>(initKind);
  const [lines, setLines] = useState<Line[]>(() => fromInit(initKind));
  const [head, setHead] = useState({
    doc_date: today, supplier_id: initSupplier ?? "", customer_id: "", reason: reasons[initKind][0],
    partner_name: suppliers.find((s) => s.id === initSupplier)?.contact ?? "", invoice_no: "", note: "",
  });

  const switchKind = (k: Kind) => {
    setKind(k);
    setHead((h) => ({ ...h, reason: reasons[k][0], partner_name: "" }));
    setLines((ls) => ls.map((l) => { const it = byId.get(l.item_id); return it ? { ...l, unit_price: priceFor(it, k) } : l; }));
  };
  const setLine = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const pick = (key: number, text: string) => {
    const t = text.trim().toLowerCase();
    const it = byLabel.get(t) ?? byCode.get(t);
    setLine(key, it ? { text: label(it), item_id: it.id, unit_price: priceFor(it, kind) } : { text, item_id: "" });
  };

  // Gộp số lượng theo mặt hàng để kiểm tồn khi một mã nằm ở nhiều dòng
  const valid = lines.filter((l) => l.item_id && num(l.quantity) > 0);
  const want = new Map<string, number>();
  valid.forEach((l) => want.set(l.item_id, (want.get(l.item_id) ?? 0) + num(l.quantity)));
  const short = kind === "out" ? [...want].filter(([id, q]) => q > (byId.get(id)?.qty ?? 0)).map(([id]) => byId.get(id)!) : [];
  const unknown = lines.filter((l) => l.text.trim() && !l.item_id).length;
  const total = valid.reduce((s, l) => s + Math.round(num(l.quantity) * num(l.unit_price)), 0);
  const problems = [
    kind === "in" && !head.supplier_id && "chưa chọn nhà cung cấp",
    !valid.length && "chưa có dòng hàng hợp lệ",
    unknown > 0 && `${unknown} dòng chưa chọn đúng mặt hàng trong danh mục`,
    short.length > 0 && `không đủ tồn: ${short.map((i) => `${i.code} (còn ${i.qty})`).join(", ")}`,
  ].filter(Boolean) as string[];

  const reset = () => { setLines([blank(), blank()]); setHead((h) => ({ ...h, supplier_id: "", customer_id: "", partner_name: "", invoice_no: "", note: "" })); };
  const save = () => start(async () => {
    const res = await createStockDoc({
      kind, doc_date: head.doc_date, supplier_id: kind === "in" ? head.supplier_id || null : null, customer_id: kind === "out" ? head.customer_id || null : null,
      reason: head.reason, partner_name: head.partner_name, invoice_no: kind === "in" ? head.invoice_no : null, note: head.note,
      items: valid.map((l) => ({ item_id: l.item_id, quantity: num(l.quantity), unit_price: num(l.unit_price) })),
    });
    if (res.error || !res.id) { toast(res.error ?? "Không lưu được phiếu", true); return; }
    toast("Đã lưu phiếu");
    router.push(`/in/kho/${res.id}`);
  });

  const field = (lbl: string, el: React.ReactNode) => <label className="block"><span className="label">{lbl}</span>{el}</label>;
  const set = (k: keyof typeof head) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setHead((h) => ({ ...h, [k]: e.target.value }));

  return (
    <div className="space-y-3">
      <div className="grid sm:inline-grid w-full sm:w-auto grid-cols-2 gap-1 p-1 rounded-xl bg-soft border border-line" role="tablist">
        {(["out", "in"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => switchKind(k)}
            className={`px-3.5 py-2 rounded-lg text-sm font-semibold whitespace-nowrap ${kind === k ? "bg-primary text-white shadow-sm" : "text-muted hover:text-fg"}`}>
            {k === "out" ? "Phiếu xuất" : "Phiếu nhập"}<span className="hidden sm:inline">{k === "out" ? " kho (02-VT)" : " kho (01-VT)"}</span>
          </button>
        ))}
      </div>

      <section className="card p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div><span className="label">Số phiếu</span><p className="input bg-soft text-primary-strong font-semibold text-sm flex items-center">{kind === "in" ? "PN" : "PX"}-{head.doc_date.slice(2, 4)}{head.doc_date.slice(5, 7)}-… (tự đánh khi lưu)</p></div>
        {field("Ngày", <input type="date" value={head.doc_date} onChange={set("doc_date")} className="input" required />)}
        {kind === "in" ? <>
          {field("Nhà cung cấp *", (
            <select value={head.supplier_id} className="input" onChange={(e) => {
              const s = suppliers.find((x) => x.id === e.target.value);
              setHead((h) => ({ ...h, supplier_id: e.target.value, partner_name: h.partner_name || s?.contact || "" }));
            }}>
              <option value="">— Chọn nhà cung cấp —</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
            </select>
          ))}
          {field("Số / ký hiệu hóa đơn", <input value={head.invoice_no} onChange={set("invoice_no")} className="input" placeholder="VD: 1C26TTL 0001234" />)}
          {field("Người giao hàng", <input value={head.partner_name} onChange={set("partner_name")} className="input" placeholder="Tự điền theo người liên hệ" />)}
        </> : <>
          {field("Khách hàng", (
            <select value={head.customer_id} onChange={set("customer_id")} className="input">
              <option value="">— Không gắn khách hàng —</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.code ? `${c.code} · ` : ""}{c.name}</option>)}
            </select>
          ))}
          {field("Người nhận hàng", <input value={head.partner_name} onChange={set("partner_name")} className="input" placeholder="Họ tên người nhận" />)}
        </>}
        {field(kind === "in" ? "Lý do nhập" : "Lý do xuất", (
          <select value={head.reason} onChange={set("reason")} className="input">{reasons[kind].map((r) => <option key={r}>{r}</option>)}</select>
        ))}
        <label className="block sm:col-span-2 lg:col-span-4"><span className="label">Ghi chú (không bắt buộc)</span><input value={head.note} onChange={set("note")} className="input" placeholder={kind === "out" ? "VD: Giao tại khoa Xét nghiệm, thanh toán CK…" : ""} /></label>
      </section>

      <section className="card p-3 sm:p-4">
        <datalist id="stock-items">{items.map((i) => <option key={i.id} value={label(i)} />)}</datalist>
        <div className="hidden lg:grid grid-cols-[2rem_minmax(0,1fr)_5rem_6rem_7rem_9rem_9rem_2.5rem] gap-2 px-1 pb-2 text-xs font-medium text-muted border-b border-line">
          <span>STT</span><span>Mã hoặc tên hàng</span><span>ĐVT</span><span className="text-right">Tồn hiện có</span><span className="text-right">Số lượng</span><span className="text-right">{kind === "in" ? "Đơn giá nhập" : "Đơn giá (giá vốn)"}</span><span className="text-right">Thành tiền</span><span />
        </div>
        <ul className="divide-y divide-line">
          {lines.map((l, i) => {
            const it = byId.get(l.item_id);
            const over = kind === "out" && it && (want.get(it.id) ?? 0) > it.qty;
            return (
              <li key={l.key} className="py-2.5 grid grid-cols-[2rem_minmax(0,1fr)_2.5rem] lg:grid-cols-[2rem_minmax(0,1fr)_5rem_6rem_7rem_9rem_9rem_2.5rem] gap-2 items-center">
                <span className="text-sm text-muted tabular-nums">{i + 1}</span>
                <input list="stock-items" value={l.text} onChange={(e) => pick(l.key, e.target.value)} className={`input ${l.text && !l.item_id ? "border-danger" : ""}`} placeholder="Gõ mã hoặc tên…" aria-label={`Hàng dòng ${i + 1}`} />
                <button type="button" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [blank()]))} className="lg:order-last w-9 h-9 rounded-lg flex items-center justify-center text-subtle hover:bg-danger-soft hover:text-danger" aria-label={`Xóa dòng ${i + 1}`}><X className="w-4 h-4" /></button>
                <div className="col-span-3 lg:col-span-5 grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-[5rem_6rem_7rem_9rem_9rem] gap-2 items-center">
                  <span className="text-sm text-muted"><span className="lg:hidden">ĐVT: </span>{it?.unit ?? "—"}</span>
                  <span className={`text-sm text-right tabular-nums ${over ? "text-danger font-semibold" : "text-muted"}`}><span className="lg:hidden">Tồn: </span>{it ? it.qty.toLocaleString("vi-VN") : "—"}</span>
                  <input inputMode="decimal" value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value })} className={`input text-right tabular-nums ${over ? "border-danger" : ""}`} placeholder="Số lượng" aria-label={`Số lượng dòng ${i + 1}`} />
                  <input inputMode="numeric" value={l.unit_price ? Number(l.unit_price.replace(/\D/g, "")).toLocaleString("vi-VN") : ""} onChange={(e) => setLine(l.key, { unit_price: e.target.value.replace(/\D/g, "") })} className="input text-right tabular-nums" placeholder="Đơn giá" aria-label={`Đơn giá dòng ${i + 1}`} />
                  <span className="col-span-2 sm:col-span-1 text-right font-semibold tabular-nums">{fmtVND(Math.round(num(l.quantity) * num(l.unit_price)))}</span>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line">
          <button type="button" onClick={() => setLines((ls) => [...ls, blank()])} className="btn-outline"><Plus className="w-4 h-4" />Thêm dòng hàng</button>
          <p className="text-lg font-bold tabular-nums">Tổng: {fmtVND(total)}</p>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        {problems.length > 0 && <p className="flex-1 min-w-[14rem] text-sm text-danger flex items-start gap-1.5"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />Chưa thể lưu: {problems.join("; ")}.</p>}
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={reset} className="btn-outline"><RotateCcw className="w-4 h-4" />Làm lại</button>
          <button type="button" onClick={save} disabled={pending || problems.length > 0} className="btn-primary"><Save className="w-4 h-4" />{pending ? "Đang lưu..." : "Lưu phiếu"}</button>
        </div>
      </div>
      <p className="text-xs text-muted">Khi lưu: số phiếu tự đánh tiếp theo tháng, tồn kho cập nhật ngay, rồi mở bản in theo mẫu {kind === "in" ? "01-VT" : "02-VT"} (in hoặc lưu PDF).</p>
    </div>
  );
}
