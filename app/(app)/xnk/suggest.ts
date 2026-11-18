import { dayKey } from "@/lib/format";
import { loadStock } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";

type Plan = { id: string; product_id: string; quantity: number; po_id: string | null; purchase_orders: { status: string } | null };
export const incomingStatus = ["nhap", "da_dat", "dang_ve", "thong_quan"];

// Đề xuất nhập = (tồn tối thiểu × 2) − tồn kho − hàng đang về (dòng đã có PO chưa nhận) − đã đưa vào KH
export async function loadImportSuggest() {
  const supabase = await createClient();
  const [stock, { data: pl }] = await Promise.all([
    loadStock(dayKey(new Date())).catch(() => []),
    supabase.from("import_plans").select("id, product_id, quantity, po_id, purchase_orders(status)").limit(5000),
  ]);
  const plans = (pl ?? []) as unknown as Plan[];
  const sum = (f: (p: Plan) => boolean) => plans.filter(f).reduce((m, p) => m.set(p.product_id, (m.get(p.product_id) ?? 0) + Number(p.quantity)), new Map<string, number>());
  const incoming = sum((p) => !!p.po_id && incomingStatus.includes(p.purchase_orders?.status ?? ""));
  const planned = sum((p) => !p.po_id);
  const suggest = stock.filter((i) => i.min_stock > 0 && i.kind !== "dich_vu")
    .map((i) => ({ ...i, incoming: incoming.get(i.id) ?? 0, planned: planned.get(i.id) ?? 0, suggest: Math.max(0, i.min_stock * 2 - i.qty - (incoming.get(i.id) ?? 0) - (planned.get(i.id) ?? 0)) }))
    .filter((i) => i.suggest > 0);
  return { stock, plans, suggest };
}
