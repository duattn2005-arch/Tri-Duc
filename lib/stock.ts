import { createClient } from "./supabase/server";
import { dayKey } from "./format";

export type StockItem = {
  id: string; code: string; name: string; kind: string; unit: string; price: number; min_stock: number; supplier_id: string | null; active: boolean;
  track_lot: boolean; track_serial: boolean; warehouse_id: string | null;
  opening: number; qty_in: number; qty_out: number; qty: number; cost: number; value: number; out90: number;
  daysLeft: number | null; below: boolean; need: number;
  // book = tồn sổ kho kế toán (theo phiếu); actual = tồn kho hiện tại (thực tế); loss = lệch chờ xử lý hủy = book − actual
  book: number; actual: number; loss: number; loss_value: number; counted_at: string | null;
};
export type Supplier = { id: string; code: string; name: string; contact_name: string | null; phone: string | null; email: string | null; address: string | null; tax_code: string | null; note: string | null; active: boolean };

export const fmtQty = (n: number) => Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 2 });
export const monthStart = (ym: string) => `${ym}-01`;
export const monthEnd = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
export const daysLeftLabel = (it: StockItem) =>
  it.qty <= 0 ? "Đã hết" : it.daysLeft == null ? "Không xuất" : it.daysLeft < 1 ? "Dưới 1 ngày" : it.daysLeft > 365 ? "> 1 năm" : `~${Math.floor(it.daysLeft)} ngày`;
// Giải thích đầy đủ khi rê chuột (nhãn ngắn để bảng gọn)
export const daysLeftTitle = (it: StockItem) =>
  it.qty <= 0 ? "Đã hết hàng" : it.daysLeft == null ? "Không xuất trong 90 ngày gần nhất: không ước được ngày hết" : `Ước còn ${Math.floor(it.daysLeft)} ngày theo mức xuất 90 ngày gần nhất`;
export const daysLeftStyle = (it: StockItem) =>
  it.qty <= 0 || (it.daysLeft != null && it.daysLeft < 7) ? "bg-danger-soft text-danger border-danger/30"
    : it.daysLeft != null && it.daysLeft < 30 ? "bg-amber-50 text-amber-700 border-amber-200"
      : it.daysLeft == null ? "bg-slate-100 text-slate-600 border-slate-200" : "bg-emerald-50 text-emerald-700 border-emerald-200";

// Nhập-xuất-tồn của mọi mặt hàng (trừ dịch vụ) trong khoảng [from, to]; to mặc định hôm nay
// shortcut: PostgREST trả tối đa 1000 dòng mỗi lần, đủ cho danh mục hiện tại; vượt 1000 mã thì phải phân trang
export async function loadStock(from: string, to = dayKey(new Date())): Promise<StockItem[]> {
  const supabase = await createClient();
  const [{ data: items }, { data: rep }, { data: counts }] = await Promise.all([
    supabase.from("product_services").select("id, code, name, kind, unit, price, min_stock, supplier_id, active, track_lot, track_serial, warehouse_id").neq("kind", "dich_vu").order("code").limit(1000),
    supabase.rpc("stock_report", { p_from: from, p_to: to }),
    // Truy vấn riêng: DB chưa chạy lại schema.sql (thiếu cột) thì chỉ mất số lệch, trang kho vẫn chạy
    supabase.from("product_services").select("id, pending_loss, counted_at").neq("kind", "dich_vu").not("counted_at", "is", null).limit(1000),
  ]);
  const cnt = new Map(((counts ?? []) as { id: string; pending_loss: number; counted_at: string }[]).map((c) => [c.id, c]));
  const by = new Map(((rep ?? []) as Record<string, number | string | null>[]).map((r) => [r.item_id as string, r]));
  return ((items ?? []) as StockItem[]).map((it) => {
    const r = by.get(it.id);
    const num = (k: string) => Number(r?.[k] ?? 0);
    const qty = num("closing"), out90 = num("out_90d"), min = Number(it.min_stock);
    const cost = r?.avg_cost != null ? Number(r.avg_cost) : Number(it.price);
    const c = cnt.get(it.id), loss = Number(c?.pending_loss ?? 0);
    return {
      ...it, min_stock: min, price: Number(it.price),
      opening: num("opening"), qty_in: num("qty_in"), qty_out: num("qty_out"), qty, cost, value: Math.max(qty, 0) * cost, out90,
      daysLeft: out90 > 0 ? qty / (out90 / 90) : null,
      below: min > 0 && qty < min,
      need: Math.max(Math.ceil(min - qty), 0),
      book: qty, actual: qty - loss, loss, loss_value: loss * cost, counted_at: c?.counted_at ?? null,
    };
  });
}

export async function loadSuppliers(): Promise<Supplier[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("suppliers").select("*").order("code").limit(1000);
  return (data ?? []) as Supplier[];
}

export type Warehouse = { id: string; code: string; name: string; active: boolean };
export type Lot = { item_id: string; warehouse_id: string; lot_no: string; serial: string; expiry_date: string | null; qty: number };

export async function loadWarehouses(): Promise<Warehouse[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("warehouses").select("id, code, name, active").order("sort").order("code");
  return (data ?? []) as Warehouse[];
}

// Lô/serial còn tồn (qty > 0), hết hạn sớm nhất trước (FEFO)
// shortcut: tối đa 5000 lô còn tồn; vượt mức thì lọc theo kho/mặt hàng phía DB
export async function loadLots(): Promise<Lot[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("stock_lots").select("item_id, warehouse_id, lot_no, serial, expiry_date, qty").gt("qty", 0)
    .order("expiry_date", { nullsFirst: false }).order("lot_no").limit(5000);
  return ((data ?? []) as Lot[]).map((l) => ({ ...l, qty: Number(l.qty) }));
}

// Cảnh báo hạn dùng của lô so với ngày `today` (YYYY-MM-DD)
export function expiryState(exp: string | null, today: string): { label: string; className: string } | null {
  if (!exp) return null;
  const days = Math.round((Date.parse(exp) - Date.parse(today)) / 864e5);
  const d = exp.split("-").reverse().join("/");
  if (days < 0) return { label: `Hết hạn ${d}`, className: "bg-danger-soft text-danger border-danger/30" };
  if (days < 90) return { label: `HSD ${d} (còn ${days} ngày)`, className: "bg-danger-soft text-danger border-danger/30" };
  if (days < 180) return { label: `HSD ${d}`, className: "bg-amber-50 text-amber-700 border-amber-200" };
  return { label: `HSD ${d}`, className: "bg-emerald-50 text-emerald-700 border-emerald-200" };
}
