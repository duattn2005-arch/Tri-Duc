import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { canStock, getProfile } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { loadLots, loadStock, loadSuppliers, loadWarehouses } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import { StockForm } from "./StockForm";

// ?loai=nhap|xuat, ?ncc=<nhà cung cấp>, ?hang=<id>:<sl>,<id>:<sl> (từ Đề nghị đặt hàng)
export default async function NewStockDocPage({ searchParams }: { searchParams: Promise<{ loai?: string; ncc?: string; hang?: string }> }) {
  const { loai, ncc, hang } = await searchParams;
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const today = dayKey(new Date());
  const supabase = await createClient();
  const [stock, suppliers, warehouses, lots, { data: customers }] = await Promise.all([
    loadStock(today),
    loadSuppliers(),
    loadWarehouses(),
    loadLots(),
    supabase.from("customers").select("id, code, name").order("name").limit(1000),
  ]);
  const initLines = (hang ?? "").split(",").map((p) => p.split(":")).filter(([id, q]) => id && Number(q) > 0).map(([id, q]) => ({ item_id: id, quantity: Number(q) }));

  return (
    <>
      <PageHeader title="Lập phiếu nhập/xuất" subtitle="Chọn kho rồi lập phiếu; hóa chất ghi số lô + hạn dùng, máy ghi serial, xuất tự lấy lô hết hạn trước" />
      <StockForm
        today={today}
        initKind={loai === "nhap" ? "in" : "out"}
        initSupplier={ncc}
        initLines={initLines}
        items={stock.filter((i) => i.active || i.qty > 0).map((i) => ({ id: i.id, code: i.code, name: i.name, unit: i.unit, cost: i.cost, price: i.price, track_lot: i.track_lot, track_serial: i.track_serial, warehouse_id: i.warehouse_id }))}
        lots={lots}
        warehouses={warehouses.filter((w) => w.active).map((w) => ({ id: w.id, code: w.code, name: w.name }))}
        suppliers={suppliers.filter((s) => s.active).map((s) => ({ id: s.id, code: s.code, name: s.name, contact: s.contact_name }))}
        customers={(customers ?? []) as { id: string; code: string; name: string }[]}
      />
    </>
  );
}
