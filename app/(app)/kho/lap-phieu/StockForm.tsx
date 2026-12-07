"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, FileCode2, Plus, RotateCcw, Save, X } from "lucide-react";
import { matchItem, parseEInvoice } from "@/lib/einvoice";
import { toast } from "@/components/Toaster";
import { fmtVND } from "@/lib/sales";
import { stockReasons as reasons } from "@/lib/stock-labels";
import { createStockDoc } from "../actions";

type Item = { id: string; code: string; name: string; unit: string; cost: number; price: number; track_lot: boolean; track_serial: boolean; warehouse_id: string | null };
type Lot = { item_id: string; warehouse_id: string; lot_no: string; serial: string; expiry_date: string | null; qty: number };
type Opt = { id: string; name: string; code?: string; contact?: string | null; tax?: string | null };
type Line = { key: number; text: string; item_id: string; quantity: string; unit_price: string; lot_no: string; expiry_date: string; serial: string };
type Kind = "in" | "out";

const label = (it: Item) => `${it.code} · ${it.name}`;
const num = (s: string) => Number(s.replace(/\./g, "").replace(",", ".")) || 0;
const dmy = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");
let seq = 0;
const blank = (): Line => ({ key: ++seq, text: "", item_id: "", quantity: "", unit_price: "", lot_no: "", expiry_date: "", serial: "" });

// Phiếu nhập/xuất kho theo kho: hóa chất bắt buộc số lô + hạn dùng, máy ghi serial; xuất gợi ý lô hết hạn trước (FEFO)
export function StockForm({ items, lots, warehouses, suppliers, customers, today, initKind, initSupplier, initLines }: {
  items: Item[]; lots: Lot[]; warehouses: Opt[]; suppliers: Opt[]; customers: Opt[]; today: string; initKind: Kind; initSupplier?: string; initLines?: { item_id: string; quantity: number }[];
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
      return it ? [{ ...blank(), text: label(it), item_id: it.id, quantity: String(l.quantity), unit_price: priceFor(it, k) }] : [];
    });
    return lines.length ? lines : [blank(), blank()];
  };
  const [kind, setKind] = useState<Kind>(initKind);
  const [lines, setLines] = useState<Line[]>(() => fromInit(initKind));
  const [head, setHead] = useState({
    doc_date: today, warehouse_id: byId.get(initLines?.[0]?.item_id ?? "")?.warehouse_id ?? warehouses[0]?.id ?? "",
    supplier_id: initSupplier ?? "", customer_id: "", reason: reasons[initKind][0],
    partner_name: suppliers.find((s) => s.id === initSupplier)?.contact ?? "", invoice_no: "", note: "",
  });

  // Lô/serial còn tồn của kho đang chọn, theo mặt hàng (đã xếp FEFO từ server)
  const lotsOf = (itemId: string) => lots.filter((l) => l.item_id === itemId && l.warehouse_id === head.warehouse_id);
  const usable = (l: Lot) => !l.expiry_date || l.expiry_date >= head.doc_date;
  const onHand = (itemId: string) => lotsOf(itemId).reduce((s, l) => s + l.qty, 0);

  const switchKind = (k: Kind) => {
    setKind(k);
    setHead((h) => ({ ...h, reason: reasons[k][0], partner_name: "" }));
    setLines((ls) => ls.map((l) => { const it = byId.get(l.item_id); return it ? { ...l, unit_price: priceFor(it, k), lot_no: "", expiry_date: "", serial: "" } : l; }));
  };
  const setLine = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const pick = (key: number, text: string) => {
    const t = text.trim().toLowerCase();
    const it = byLabel.get(t) ?? byCode.get(t);
    setLine(key, it ? { text: label(it), item_id: it.id, unit_price: priceFor(it, kind), lot_no: "", expiry_date: "", serial: "", ...(it.track_serial ? { quantity: "1" } : {}) } : { text, item_id: "" });
  };

  // Kiểm tồn theo lô: dòng chọn lô đích danh so với lô đó; dòng "tự động" so với tổng lô còn hạn
  const valid = lines.filter((l) => l.item_id && num(l.quantity) > 0);
  const want = new Map<string, number>();
  valid.forEach((l) => {
    const it = byId.get(l.item_id)!;
    const k = `${l.item_id}|${it.track_lot && !l.lot_no ? "*" : l.lot_no}|${l.serial}`;
    want.set(k, (want.get(k) ?? 0) + num(l.quantity));
  });
  const avail = (k: string) => {
    const [itemId, lot, serial] = k.split("|");
    const ls = lotsOf(itemId).filter((l) => l.serial === serial);
    return lot === "*" ? ls.filter(usable).reduce((s, l) => s + l.qty, 0) : ls.filter((l) => l.lot_no === lot).reduce((s, l) => s + l.qty, 0);
  };
  const shortKeys = kind === "out" ? [...want].filter(([k, q]) => q > avail(k)).map(([k]) => k) : [];
  const isShort = (l: Line) => { const it = byId.get(l.item_id); return !!it && shortKeys.includes(`${l.item_id}|${it.track_lot && !l.lot_no ? "*" : l.lot_no}|${l.serial}`); };
  const unknown = lines.filter((l) => l.text.trim() && !l.item_id).length;
  const needLot = kind === "in" ? valid.filter((l) => byId.get(l.item_id)!.track_lot && (!l.lot_no.trim() || !l.expiry_date)).length : 0;
  const needSerial = valid.filter((l) => byId.get(l.item_id)!.track_serial && (!l.serial.trim() || num(l.quantity) !== 1)).length;
  const serials = valid.filter((l) => l.serial.trim()).map((l) => `${l.item_id}|${l.serial.trim()}`);
  const dupSerial = serials.length !== new Set(serials).size;
  const total = valid.reduce((s, l) => s + Math.round(num(l.quantity) * num(l.unit_price)), 0);
  const problems = [
    !head.warehouse_id && "chưa chọn kho",
    kind === "in" && !head.supplier_id && "chưa chọn nhà cung cấp",
    !valid.length && "chưa có dòng hàng hợp lệ",
    unknown > 0 && `${unknown} dòng chưa chọn đúng mặt hàng trong danh mục`,
    needLot > 0 && `${needLot} dòng hóa chất thiếu số lô hoặc hạn sử dụng`,
    needSerial > 0 && `${needSerial} dòng máy cần serial, mỗi dòng 1 chiếc`,
    dupSerial && "trùng serial",
    shortKeys.length > 0 && `không đủ tồn tại kho đã chọn: ${[...new Set(shortKeys.map((k) => byId.get(k.split("|")[0])!.code))].join(", ")}`,
  ].filter(Boolean) as string[];

  const reset = () => { setLines([blank(), blank()]); setHead((h) => ({ ...h, supplier_id: "", customer_id: "", partner_name: "", invoice_no: "", note: "" })); };
  const save = () => start(async () => {
    const res = await createStockDoc({
      kind, doc_date: head.doc_date, warehouse_id: head.warehouse_id,
      supplier_id: kind === "in" ? head.supplier_id || null : null, customer_id: kind === "out" ? head.customer_id || null : null,
      reason: head.reason, partner_name: head.partner_name, invoice_no: kind === "in" ? head.invoice_no : null, note: head.note,
      items: valid.map((l) => ({
        item_id: l.item_id, quantity: num(l.quantity), unit_price: num(l.unit_price),
        lot_no: l.lot_no.trim() || null, expiry_date: kind === "in" ? l.expiry_date || null : null, serial: l.serial.trim() || null,
      })),
    });
    if (res.error || !res.id) { toast(res.error ?? "Không lưu được phiếu", true); return; }
    toast("Đã lưu phiếu");
    router.push(`/in/kho/${res.id}`);
  });

  // Đọc file XML hóa đơn điện tử của NCC: điền NCC (theo MST), số HĐ, ngày, dòng hàng (ghép theo mã/tên); dòng chưa ghép được để người dùng chọn
  const [xmlNote, setXmlNote] = useState("");
  const readXml = async (file: File) => {
    try {
      const inv = parseEInvoice(await file.text());
      const sup = suppliers.find((s) => s.tax && s.tax.replace(/\D/g, "") === inv.seller.tax.replace(/\D/g, ""));
      if (kind !== "in") switchKind("in");
      setHead((h) => ({
        ...h, doc_date: /^\d{4}-\d{2}-\d{2}$/.test(inv.date) ? inv.date : h.doc_date, supplier_id: sup?.id ?? h.supplier_id,
        partner_name: h.partner_name || sup?.contact || "", invoice_no: `${inv.form}${inv.series} ${inv.number}`.trim(),
        note: h.note || `Hóa đơn điện tử ${inv.seller.name}`,
      }));
      const missing: string[] = [];
      setLines(inv.lines.map((l) => {
        const it = matchItem(l, items);
        if (!it) missing.push(l.name);
        return { ...blank(), text: it ? label(it) : l.name, item_id: it?.id ?? "", quantity: String(l.quantity || 1), unit_price: String(Math.round(l.price || l.amount / (l.quantity || 1))) };
      }));
      setXmlNote([
        `Đã đọc HĐ ${inv.series} số ${inv.number} của ${inv.seller.name} (MST ${inv.seller.tax}), ${inv.lines.length} dòng, tổng thanh toán ${fmtVND(inv.total)}.`,
        !sup && `Chưa có nhà cung cấp MST ${inv.seller.tax}: thêm ở Kho › Nhà cung cấp rồi chọn lại.`,
        missing.length && `${missing.length} dòng chưa có trong danh mục, chọn mặt hàng: ${missing.join("; ")}.`,
      ].filter(Boolean).join(" "));
    } catch (e) { toast(e instanceof Error ? e.message : "Không đọc được file XML", true); }
  };

  const field = (lbl: string, el: React.ReactNode) => <label className="block"><span className="label">{lbl}</span>{el}</label>;
  const set = (k: keyof typeof head) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setHead((h) => ({ ...h, [k]: e.target.value }));

  // Ô lô / HSD / serial dưới dòng hàng
  const lotFields = (l: Line, it: Item, i: number) => {
    if (kind === "in") return (
      <div className="col-span-3 lg:col-span-8 lg:pl-10 grid grid-cols-2 sm:grid-cols-3 gap-2">
        {it.track_lot && <>
          <input value={l.lot_no} onChange={(e) => setLine(l.key, { lot_no: e.target.value })} className={`input ${!l.lot_no.trim() ? "border-amber-400" : ""}`} placeholder="Số lô *" aria-label={`Số lô dòng ${i + 1}`} />
          <label className="flex items-center gap-2"><span className="text-xs text-muted whitespace-nowrap">HSD *</span><input type="date" value={l.expiry_date} onChange={(e) => setLine(l.key, { expiry_date: e.target.value })} className={`input ${!l.expiry_date ? "border-amber-400" : ""}`} aria-label={`Hạn sử dụng dòng ${i + 1}`} /></label>
        </>}
        {it.track_serial && <input value={l.serial} onChange={(e) => setLine(l.key, { serial: e.target.value })} className={`input ${!l.serial.trim() ? "border-amber-400" : ""}`} placeholder="Số serial *" aria-label={`Serial dòng ${i + 1}`} />}
      </div>
    );
    const ls = lotsOf(it.id);
    const auto = it.track_lot && !l.lot_no ? fefoPlan(ls.filter((x) => x.serial === l.serial && usable(x)), num(l.quantity)) : [];
    const chosen = ls.find((x) => x.lot_no === l.lot_no && x.serial === l.serial);
    const expired = chosen && !usable(chosen);
    return (
      <div className="col-span-3 lg:col-span-8 lg:pl-10 space-y-1">
        <div className="grid sm:grid-cols-2 gap-2">
          {it.track_lot && (
            <select value={l.lot_no} onChange={(e) => setLine(l.key, { lot_no: e.target.value })} className={`input ${expired ? "border-danger" : ""}`} aria-label={`Lô xuất dòng ${i + 1}`}>
              <option value="">Tự động: lô hết hạn trước (FEFO)</option>
              {[...new Map(ls.filter((x) => x.serial === l.serial).map((x) => [x.lot_no, x])).values()].map((x) => (
                <option key={x.lot_no} value={x.lot_no}>{x.lot_no} · HSD {dmy(x.expiry_date) || "—"} · còn {x.qty.toLocaleString("vi-VN")}{usable(x) ? "" : " · HẾT HẠN"}</option>
              ))}
            </select>
          )}
          {it.track_serial && (
            <select value={l.serial} onChange={(e) => setLine(l.key, { serial: e.target.value, quantity: "1" })} className={`input ${!l.serial ? "border-amber-400" : ""}`} aria-label={`Serial dòng ${i + 1}`}>
              <option value="">— Chọn serial —</option>
              {ls.filter((x) => !it.track_lot || x.lot_no === l.lot_no || !l.lot_no).map((x) => <option key={`${x.lot_no}|${x.serial}`} value={x.serial}>{x.serial}{x.lot_no ? ` · lô ${x.lot_no}` : ""}</option>)}
            </select>
          )}
        </div>
        {auto.length > 0 && <p className="text-xs text-muted">Sẽ xuất: {auto.map((x) => `lô ${x.lot_no} (HSD ${dmy(x.expiry_date) || "—"}) × ${x.take.toLocaleString("vi-VN")}`).join("; ")}</p>}
        {expired && <p className="text-xs text-danger flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" />Lô {chosen.lot_no} đã hết hạn {dmy(chosen.expiry_date)}: chỉ xuất khi hủy/trả hàng.</p>}
        {it.track_lot && !l.lot_no && ls.some((x) => !usable(x)) && <p className="text-xs text-amber-700">Có lô đã hết hạn trong kho, không tự xuất.</p>}
      </div>
    );
  };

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
      <label className="btn-outline cursor-pointer sm:ml-2" title="Chọn file .xml hóa đơn điện tử nhà cung cấp gửi để tự điền phiếu nhập">
        <FileCode2 className="w-4 h-4" />Đọc hóa đơn điện tử (XML)
        <input type="file" accept=".xml,text/xml,application/xml" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) readXml(f); }} />
      </label>
      {xmlNote && <p className="text-sm text-primary-strong bg-primary-soft border border-primary-line rounded-lg px-3 py-2">{xmlNote}</p>}

      <section className="card p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="block"><span className="label">Số phiếu</span><span className="input bg-soft text-primary-strong font-semibold text-sm flex items-center whitespace-nowrap overflow-hidden" title="Số phiếu tự đánh khi lưu">{kind === "in" ? "PN" : "PX"}-{head.doc_date.slice(2, 4)}{head.doc_date.slice(5, 7)}-… (tự đánh)</span></label>
        {field("Ngày", <input type="date" value={head.doc_date} onChange={set("doc_date")} className="input" required />)}
        {field(kind === "in" ? "Nhập tại kho *" : "Xuất tại kho *", (
          <select value={head.warehouse_id} className="input" onChange={(e) => {
            setHead((h) => ({ ...h, warehouse_id: e.target.value }));
            if (kind === "out") setLines((ls) => ls.map((l) => ({ ...l, lot_no: "", serial: "" })));
          }}>
            {warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} · {w.name}</option>)}
          </select>
        ))}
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
        <label className="block sm:col-span-2 lg:col-span-4"><span className="label">Ghi chú</span><input value={head.note} onChange={set("note")} className="input" placeholder={kind === "out" ? "VD: Giao tại khoa Xét nghiệm, thanh toán CK…" : ""} /></label>
      </section>

      <section className="card p-3 sm:p-4">
        <datalist id="stock-items">{items.map((i) => <option key={i.id} value={label(i)} />)}</datalist>
        <div className="hidden lg:grid grid-cols-[2rem_minmax(0,1fr)_5rem_6rem_7rem_9rem_9rem_2.5rem] gap-2 px-1 pb-2 text-xs font-medium text-muted border-b border-line">
          <span>STT</span><span>Mã hoặc tên hàng</span><span>ĐVT</span><span className="text-right">Tồn tại kho</span><span className="text-right">Số lượng</span><span className="text-right">{kind === "in" ? "Đơn giá nhập" : "Đơn giá (giá vốn)"}</span><span className="text-right">Thành tiền</span><span />
        </div>
        <ul className="divide-y divide-line">
          {lines.map((l, i) => {
            const it = byId.get(l.item_id);
            const over = kind === "out" && isShort(l);
            return (
              <li key={l.key} className="py-2.5 grid grid-cols-[2rem_minmax(0,1fr)_2.5rem] lg:grid-cols-[2rem_minmax(0,1fr)_5rem_6rem_7rem_9rem_9rem_2.5rem] gap-2 items-center">
                <span className="text-sm text-muted tabular-nums">{i + 1}</span>
                <input list="stock-items" value={l.text} onChange={(e) => pick(l.key, e.target.value)} className={`input ${l.text && !l.item_id ? "border-danger" : ""}`} placeholder="Gõ mã hoặc tên…" aria-label={`Hàng dòng ${i + 1}`} />
                <button type="button" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [blank()]))} className="lg:order-last w-9 h-9 rounded-lg flex items-center justify-center text-subtle hover:bg-danger-soft hover:text-danger" aria-label={`Xóa dòng ${i + 1}`}><X className="w-4 h-4" /></button>
                <div className="col-span-3 lg:col-span-5 grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-[5rem_6rem_7rem_9rem_9rem] gap-2 items-center">
                  <span className="text-sm text-muted"><span className="lg:hidden">ĐVT: </span>{it?.unit ?? "—"}</span>
                  <span className={`text-sm text-right tabular-nums ${over ? "text-danger font-semibold" : "text-muted"}`}><span className="lg:hidden">Tồn: </span>{it ? onHand(it.id).toLocaleString("vi-VN") : "—"}</span>
                  <input inputMode="decimal" value={l.quantity} readOnly={it?.track_serial} onChange={(e) => setLine(l.key, { quantity: e.target.value })} className={`input text-right tabular-nums ${over ? "border-danger" : ""}`} placeholder="Số lượng" aria-label={`Số lượng dòng ${i + 1}`} />
                  <input inputMode="numeric" value={l.unit_price ? Number(l.unit_price.replace(/\D/g, "")).toLocaleString("vi-VN") : ""} onChange={(e) => setLine(l.key, { unit_price: e.target.value.replace(/\D/g, "") })} className="input text-right tabular-nums" placeholder="Đơn giá" aria-label={`Đơn giá dòng ${i + 1}`} />
                  <span className="col-span-2 sm:col-span-1 text-right font-semibold tabular-nums">{fmtVND(Math.round(num(l.quantity) * num(l.unit_price)))}</span>
                </div>
                {it && (it.track_lot || it.track_serial) && lotFields(l, it, i)}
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
      <p className="text-xs text-muted">Khi lưu: số phiếu tự đánh tiếp theo tháng, tồn kho theo kho/lô cập nhật ngay, rồi mở bản in theo mẫu {kind === "in" ? "01-VT" : "02-VT"} (in hoặc lưu PDF).</p>
    </div>
  );
}

// Chia số lượng xuất theo lô còn hạn, hết hạn sớm nhất trước (khớp stock_doc_create phía DB)
function fefoPlan(lots: Lot[], qty: number) {
  const out: (Lot & { take: number })[] = [];
  let left = qty;
  for (const l of [...lots].sort((a, b) => (a.expiry_date ?? "9999").localeCompare(b.expiry_date ?? "9999") || a.lot_no.localeCompare(b.lot_no))) {
    if (left <= 0) break;
    const take = Math.min(left, l.qty);
    out.push({ ...l, take });
    left -= take;
  }
  return out;
}
