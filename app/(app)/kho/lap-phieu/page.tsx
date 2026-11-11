import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { canStock, getProfile } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { loadStock, loadSuppliers } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import { StockForm } from "./StockForm";

// ?loai=nhap|xuat, ?ncc=<nhà cung cấp>, ?hang=<id>:<sl>,<id>:<sl> (từ Đề nghị đặt hàng)
export default async function NewStockDocPage({ searchParams }: { searchParams: Promise<{ loai?: string; ncc?: string; hang?: string }> }) {
  const { loai, ncc, hang } = await searchParams;
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const today = dayKey(new Date());
  const supabase = await createClient();
  const [stock, suppliers, { data: customers }] = await Promise.all([
    loadStock(today),
    loadSuppliers(),
    supabase.from("customers").select("id, code, name").order("name").limit(1000),
  ]);
  const initLines = (hang ?? "").split(",").map((p) => p.split(":")).filter(([id, q]) => id && Number(q) > 0).map(([id, q]) => ({ item_id: id, quantity: Number(q) }));

  return (
    <>
      <PageHeader title="Lập phiếu nhập/xuất" subtitle="Phiếu xuất kho 02-VT và phiếu nhập kho 01-VT; tồn kho cập nhật ngay khi lưu" />
      <StockForm
        today={today}
        initKind={loai === "nhap" ? "in" : "out"}
        initSupplier={ncc}
        initLines={initLines}
        items={stock.filter((i) => i.active || i.qty > 0).map((i) => ({ id: i.id, code: i.code, name: i.name, unit: i.unit, qty: i.qty, cost: i.cost, price: i.price }))}
        suppliers={suppliers.filter((s) => s.active).map((s) => ({ id: s.id, code: s.code, name: s.name, contact: s.contact_name }))}
        customers={(customers ?? []) as { id: string; code: string; name: string }[]}
      />
    </>
  );
}
