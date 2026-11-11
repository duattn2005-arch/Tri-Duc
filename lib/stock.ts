import { createClient } from "./supabase/server";
import { dayKey } from "./format";

export type StockItem = {
  id: string; code: string; name: string; kind: string; unit: string; price: number; min_stock: number; supplier_id: string | null; active: boolean;
  opening: number; qty_in: number; qty_out: number; qty: number; cost: number; value: number; out90: number;
  daysLeft: number | null; below: boolean; need: number;
};
export type Supplier = { id: string; code: string; name: string; contact_name: string | null; phone: string | null; email: string | null; address: string | null; tax_code: string | null; note: string | null; active: boolean };

export const fmtQty = (n: number) => Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 2 });
export const monthStart = (ym: string) => `${ym}-01`;
export const monthEnd = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
export const daysLeftLabel = (it: StockItem) =>
  it.qty <= 0 ? "Đã hết" : it.daysLeft == null ? "Không xuất 90 ngày" : it.daysLeft < 1 ? "Dưới 1 ngày" : `~${Math.floor(it.daysLeft)} ngày`;
export const daysLeftStyle = (it: StockItem) =>
  it.qty <= 0 || (it.daysLeft != null && it.daysLeft < 7) ? "bg-danger-soft text-danger border-danger/30"
    : it.daysLeft != null && it.daysLeft < 30 ? "bg-amber-50 text-amber-700 border-amber-200"
      : it.daysLeft == null ? "bg-slate-100 text-slate-600 border-slate-200" : "bg-emerald-50 text-emerald-700 border-emerald-200";

// Nhập-xuất-tồn của mọi mặt hàng (trừ dịch vụ) trong khoảng [from, to]; to mặc định hôm nay
// shortcut: PostgREST trả tối đa 1000 dòng mỗi lần, đủ cho danh mục hiện tại; vượt 1000 mã thì phải phân trang
export async function loadStock(from: string, to = dayKey(new Date())): Promise<StockItem[]> {
  const supabase = await createClient();
  const [{ data: items }, { data: rep }] = await Promise.all([
    supabase.from("product_services").select("id, code, name, kind, unit, price, min_stock, supplier_id, active").neq("kind", "dich_vu").order("code").limit(1000),
    supabase.rpc("stock_report", { p_from: from, p_to: to }),
  ]);
  const by = new Map(((rep ?? []) as Record<string, number | string | null>[]).map((r) => [r.item_id as string, r]));
  return ((items ?? []) as StockItem[]).map((it) => {
    const r = by.get(it.id);
    const num = (k: string) => Number(r?.[k] ?? 0);
    const qty = num("closing"), out90 = num("out_90d"), min = Number(it.min_stock);
    const cost = r?.avg_cost != null ? Number(r.avg_cost) : Number(it.price);
    return {
      ...it, min_stock: min, price: Number(it.price),
      opening: num("opening"), qty_in: num("qty_in"), qty_out: num("qty_out"), qty, cost, value: Math.max(qty, 0) * cost, out90,
      daysLeft: out90 > 0 ? qty / (out90 / 90) : null,
      below: min > 0 && qty < min,
      need: Math.max(Math.ceil(min - qty), 0),
    };
  });
}

export async function loadSuppliers(): Promise<Supplier[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("suppliers").select("*").order("code").limit(1000);
  return (data ?? []) as Supplier[];
}
