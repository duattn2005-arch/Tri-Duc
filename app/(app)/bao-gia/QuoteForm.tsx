"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Loader2, PackagePlus, Plus, Save, Send, Trash2 } from "lucide-react";
import { toast } from "@/components/Toaster";
import { fmtVND, lineCalc, quoteTotals, vatOptions, vndInWords } from "@/lib/sales";
import { saveQuote, type QuoteInput, type QuoteItemInput } from "./actions";

export type Cust = { id: string; code: string; name: string; address: string | null; contact_name: string | null; phone: string | null; email: string | null };
export type Prod = { id: string; code: string; name: string; description: string | null; unit: string; price: number; vat_rate: number | null };
type Item = QuoteItemInput & { key: string };

let seq = 0;
const key = () => `n${++seq}`;
const num = (v: string) => Number(v.replace(/\./g, "").replace(",", ".")) || 0;
const money = (n: number) => (n ? Math.round(n).toLocaleString("vi-VN") : "");

const Section = ({ n, title, children, aside }: { n: string; title: string; children: React.ReactNode; aside?: React.ReactNode }) => (
  <section className="card p-4 lg:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
      <h2 className="text-base font-bold flex items-center gap-2"><span className="w-7 h-7 rounded-lg bg-primary-soft text-primary text-[13px] font-bold flex items-center justify-center">{n}</span>{title}</h2>
      {aside}
    </div>
    {children}
  </section>
);
const F = ({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) => (
  <label className={`block min-w-0 ${className}`}><span className="label">{label}</span>{children}</label>
);

export function QuoteForm({ quote, items: initialItems, customers, devices, products, defaults, bank, lead, author }: {
  quote: ({ id: string; code: string } & QuoteInput) | null; items: QuoteItemInput[]; customers: Cust[]; devices: { id: string; name: string; code: string; customer_id: string | null }[];
  products: Prod[]; defaults: QuoteInput; bank: string; lead: boolean; author: string;
}) {
  const router = useRouter();
  const [d, setD] = useState<QuoteInput>(quote ?? defaults);
  const [items, setItems] = useState<Item[]>(() => initialItems.map((it) => ({ ...it, key: key() })));
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const set = (k: keyof QuoteInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value });
  const prodById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const totals = quoteTotals(items);
  const showDisc = lead || items.some((i) => i.discount_pct);

  // Chọn khách hàng: điền sẵn liên hệ/địa chỉ (không ghi đè chỗ đã nhập)
  const pickCustomer = (id: string) => {
    const c = customers.find((x) => x.id === id);
    setD({ ...d, customer_id: id, device_id: "", contact_name: d.contact_name || c?.contact_name || "", address: d.address || c?.address || "", phone: d.phone || c?.phone || "", email: d.email || c?.email || "" });
  };
  const addProduct = (id: string) => {
    const p = prodById.get(id);
    if (!p) return;
    setItems([...items, { key: key(), product_service_id: p.id, code: p.code, name: p.name, description: p.description ?? "", unit: p.unit, quantity: 1, unit_price: Number(p.price), discount_pct: 0, vat_rate: p.vat_rate == null ? null : Number(p.vat_rate) }]);
  };
  const addFree = () => setItems([...items, { key: key(), product_service_id: null, code: "", name: "", description: "", unit: "Cái", quantity: 1, unit_price: 0, discount_pct: 0, vat_rate: null }]);
  const upd = (k: string, patch: Partial<Item>) => setItems(items.map((i) => (i.key === k ? { ...i, ...patch } : i)));

  const submit = (send: boolean) => {
    setError(undefined);
    start(async () => {
      const res = await saveQuote(quote?.id ?? null, d, items.map(({ key: _k, ...it }) => it), send).catch(() => ({ error: "Không gửi được: kiểm tra kết nối mạng rồi thử lại.", id: undefined }));
      if (res.error) { setError(res.error); return; }
      toast(send ? "Đã lưu và gửi duyệt" : "Đã lưu báo giá");
      router.push(`/bao-gia/${res.id}`);
    });
  };

  const devs = devices.filter((x) => x.customer_id === d.customer_id);
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(false); }} className="space-y-4 pb-28 lg:pb-0">
      <Section n="A" title="Thông tin báo giá">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <F label="Mã báo giá"><input value={quote?.code ?? "Tự động khi lưu"} readOnly className="input bg-soft font-mono text-muted" /></F>
          <F label="Ngày lập *"><input type="date" value={d.issue_date} onChange={set("issue_date")} required className="input" /></F>
          <F label="Ngày hết hiệu lực"><input type="date" value={d.valid_until} min={d.issue_date} onChange={set("valid_until")} className="input" /></F>
          <F label="Người lập"><input value={author} readOnly className="input bg-soft text-muted" /></F>
          <F label="Khách hàng *" className="sm:col-span-2">
            <select value={d.customer_id} onChange={(e) => pickCustomer(e.target.value)} required className="input">
              <option value="">Chọn khách hàng…</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
            </select>
            <Link href="/khach-hang?tao=1" target="_blank" className="inline-block mt-1 text-xs font-semibold text-primary hover:underline">+ Thêm khách hàng mới</Link>
          </F>
          <F label="Người liên hệ"><input value={d.contact_name} onChange={set("contact_name")} className="input" /></F>
          <F label="Điện thoại"><input value={d.phone} onChange={set("phone")} inputMode="tel" className="input" /></F>
          <F label="Địa chỉ" className="sm:col-span-2"><input value={d.address} onChange={set("address")} className="input" /></F>
          <F label="Email"><input type="email" value={d.email} onChange={set("email")} className="input" /></F>
          <F label="Thiết bị liên quan">
            <select value={d.device_id} onChange={set("device_id")} className="input" disabled={!devs.length}>
              <option value="">{devs.length ? "Không chọn" : "Khách hàng chưa có thiết bị"}</option>
              {devs.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.code})</option>)}
            </select>
          </F>
          <F label="Nội dung báo giá *" className="sm:col-span-2 lg:col-span-4"><input value={d.subject} onChange={set("subject")} required placeholder="Vd. Báo giá máy phân tích sinh hóa tự động CS-680 và thiết bị đi kèm" className="input" /></F>
        </div>
      </Section>

      <Section n="B" title="Hàng hóa, vật tư và dịch vụ" aside={<span className="text-xs text-muted">{items.length} dòng</span>}>
        <div className="hidden lg:grid grid-cols-[28px_minmax(0,1fr)_72px_68px_124px_64px_144px_120px_40px] gap-2 px-1 pb-2 text-xs font-medium text-muted border-b border-line">
          <span>STT</span><span>Tên, mã, mô tả / quy cách</span><span>ĐVT</span><span className="text-right">SL</span><span className="text-right">Đơn giá</span><span className="text-right">{showDisc ? "CK %" : ""}</span><span>VAT</span><span className="text-right">Thành tiền</span><span />
        </div>
        {!items.length && <p className="text-sm text-muted py-6 text-center">Chưa có dòng nào. Chọn hàng hóa từ danh mục bên dưới{lead ? " hoặc thêm dòng tự do" : ""}.</p>}
        <ol className="divide-y divide-line">
          {items.map((it, i) => {
            const c = lineCalc(it.quantity, it.unit_price, it.discount_pct, it.vat_rate);
            const locked = !lead; // NVKD dùng đúng giá/thuế danh mục (database cũng ép)
            const free = !it.product_service_id;
            return (
              <li key={it.key} className="py-3 grid grid-cols-6 lg:grid-cols-[28px_minmax(0,1fr)_72px_68px_124px_64px_144px_120px_40px] gap-2 items-start" aria-label={`Dòng ${i + 1}`}>
                <span className="col-span-1 lg:col-span-1 pt-2.5 text-sm font-semibold text-muted tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <div className="col-span-4 lg:col-span-1 space-y-1.5 min-w-0">
                  <input value={it.name} onChange={(e) => upd(it.key, { name: e.target.value })} readOnly={!free && !lead} placeholder="Tên thiết bị / linh kiện / dịch vụ" aria-label="Tên hàng" className="input font-semibold" />
                  <div className="flex gap-1.5">
                    <input value={it.code} onChange={(e) => upd(it.key, { code: e.target.value })} readOnly={!free} placeholder="Mã hàng" aria-label="Mã hàng" className="input w-28 font-mono text-xs" />
                    {!free && <span className="self-center text-xs text-subtle">Theo danh mục</span>}
                  </div>
                  <textarea value={it.description} onChange={(e) => upd(it.key, { description: e.target.value })} rows={it.description.split("\n").length > 2 ? 4 : 2} placeholder="Mô tả, quy cách, cấu hình (mỗi ý một dòng)" aria-label="Mô tả" className="input text-[13px]" />
                </div>
                <button type="button" onClick={() => setItems(items.filter((x) => x.key !== it.key))} className="col-span-1 lg:order-last justify-self-end w-10 h-10 rounded-lg flex items-center justify-center text-subtle hover:text-danger hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-primary" aria-label={`Xóa dòng ${i + 1}`}><Trash2 className="w-4 h-4" /></button>
                <F label="ĐVT" className="col-span-2 lg:col-span-1 [&>.label]:lg:sr-only"><input value={it.unit} onChange={(e) => upd(it.key, { unit: e.target.value })} aria-label="Đơn vị tính" className="input" /></F>
                <F label="Số lượng" className="col-span-2 lg:col-span-1 [&>.label]:lg:sr-only"><input type="number" min="0.001" step="any" value={it.quantity || ""} onChange={(e) => upd(it.key, { quantity: Number(e.target.value) })} aria-label="Số lượng" className="input text-right tabular-nums" /></F>
                <F label="Đơn giá (VNĐ)" className="col-span-2 lg:col-span-1 [&>.label]:lg:sr-only"><input value={money(it.unit_price)} onChange={(e) => upd(it.key, { unit_price: num(e.target.value) })} readOnly={locked} inputMode="numeric" aria-label="Đơn giá" className={`input text-right tabular-nums ${locked ? "bg-soft" : ""}`} /></F>
                <F label="Chiết khấu %" className={`col-span-2 lg:col-span-1 [&>.label]:lg:sr-only ${showDisc ? "" : "lg:invisible"}`}><input type="number" min="0" max="100" step="any" value={it.discount_pct || ""} onChange={(e) => upd(it.key, { discount_pct: Number(e.target.value) })} aria-label="Chiết khấu phần trăm" className="input text-right tabular-nums" /></F>
                <F label="Thuế VAT" className="col-span-2 lg:col-span-1 [&>.label]:lg:sr-only">
                  <select value={it.vat_rate == null ? "" : String(it.vat_rate)} onChange={(e) => upd(it.key, { vat_rate: e.target.value === "" ? null : Number(e.target.value) })} disabled={locked} aria-label="Thuế VAT" className="input">
                    {vatOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </F>
                <div className="col-span-2 lg:col-span-1 text-right">
                  <span className="label lg:sr-only">Thành tiền (trước VAT)</span>
                  <p className="pt-2 font-bold tabular-nums">{fmtVND(c.amount - c.discount)}</p>
                  {(c.discount > 0 || c.tax > 0) && <p className="text-xs text-muted tabular-nums">{c.discount > 0 && `CK −${money(c.discount)}`}{c.discount > 0 && c.tax > 0 && " · "}{c.tax > 0 && `VAT +${money(c.tax)}`}</p>}
                </div>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-2 pt-3 border-t border-line">
          <label className="relative flex-1 min-w-[220px]">
            <PackagePlus className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-primary pointer-events-none" />
            <select value="" onChange={(e) => addProduct(e.target.value)} className="input pl-9" aria-label="Thêm từ danh mục">
              <option value="">{products.length ? "Thêm hàng hóa / dịch vụ từ danh mục…" : "Danh mục trống"}</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name} · {fmtVND(p.price)}</option>)}
            </select>
          </label>
          {lead && <button type="button" onClick={addFree} className="btn-outline"><Plus className="w-4 h-4" />Thêm dòng tự do</button>}
        </div>
        {!lead && <p className="text-xs text-muted mt-2">Đơn giá và thuế lấy theo danh mục. Cần giá khác hoặc mặt hàng ngoài danh mục, nhờ trưởng bộ phận kinh doanh.</p>}
      </Section>

      <Section n="C" title="Tổng kết">
        <dl className="ml-auto max-w-md space-y-1.5 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-muted">Tạm tính</dt><dd className="tabular-nums font-medium">{fmtVND(totals.subtotal)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted">Tổng chiết khấu</dt><dd className="tabular-nums font-medium">{totals.discount ? `−${fmtVND(totals.discount)}` : fmtVND(0)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted">Tổng thuế VAT</dt><dd className="tabular-nums font-medium">{fmtVND(totals.tax)}</dd></div>
          <div className="flex justify-between gap-4 pt-2 border-t border-line text-base"><dt className="font-bold">Tổng thanh toán</dt><dd className="tabular-nums font-bold text-primary" data-testid="quote-total">{fmtVND(totals.total)}</dd></div>
          <p className="text-[13px] italic text-muted text-right">Bằng chữ: {vndInWords(totals.total)}</p>
        </dl>
      </Section>

      <Section n="D" title="Điều khoản">
        <div className="grid sm:grid-cols-2 gap-3">
          <F label="Giá cả"><textarea value={d.price_terms} onChange={set("price_terms")} rows={2} className="input" /></F>
          <F label="Thời gian giao hàng / thực hiện"><textarea value={d.delivery_terms} onChange={set("delivery_terms")} rows={2} className="input" /></F>
          <F label="Địa điểm giao hàng"><input value={d.delivery_place} onChange={set("delivery_place")} className="input" /></F>
          <F label="Hiệu lực báo giá"><input value={d.validity_terms} onChange={set("validity_terms")} className="input" /></F>
          <F label="Thời hạn bảo hành"><textarea value={d.warranty_terms} onChange={set("warranty_terms")} rows={2} placeholder="Vd. 12 tháng theo tiêu chuẩn nhà sản xuất" className="input" /></F>
          <F label="Điều kiện thanh toán"><textarea value={d.payment_terms} onChange={set("payment_terms")} rows={6} className="input" /></F>
          <F label="Ghi chú bổ sung" className="sm:col-span-2"><textarea value={d.note} onChange={set("note")} rows={2} className="input" /></F>
        </div>
        <div className="mt-3 rounded-xl bg-soft p-3 text-[13px]">
          <p className="font-semibold mb-0.5">Thông tin chuyển khoản (in trên báo giá)</p>
          <p className="whitespace-pre-line text-muted">{bank || "Chưa cấu hình. Quản trị viên nhập ở Cài đặt báo giá."}</p>
        </div>
      </Section>

      {error && <p className="animate-fade text-sm text-danger bg-danger-soft border border-danger/30 rounded-xl px-3 py-2" role="alert">{error}</p>}
      {/* Thanh nút: điện thoại dính đáy trên thanh điều hướng */}
      <div className="fixed lg:static inset-x-0 md:left-[84px] bottom-[calc(88px+env(safe-area-inset-bottom))] md:bottom-0 rounded-t-2xl md:rounded-none z-30 flex gap-2 p-3 lg:p-0 bg-surface/95 lg:bg-transparent backdrop-blur border-t border-line lg:border-0 lg:justify-end">
        <Link href={quote ? `/bao-gia/${quote.id}` : "/bao-gia"} className="btn-outline">Hủy</Link>
        <button type="submit" disabled={pending} className="btn-outline flex-1 lg:flex-none">{pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}Lưu nháp</button>
        <button type="button" disabled={pending} onClick={() => submit(true)} className="btn-primary flex-1 lg:flex-none"><Send className="w-4 h-4" /><span className="sm:hidden">Gửi duyệt</span><span className="hidden sm:inline">Lưu & gửi duyệt</span></button>
      </div>
    </form>
  );
}
