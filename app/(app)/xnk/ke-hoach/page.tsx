import Link from "next/link";
import { FilePlus2, ListPlus, Lightbulb } from "lucide-react";
import { ActionButton } from "@/components/forms";
import { Card, DataTable } from "@/components/ui";
import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { fmtQty, loadStock, loadSuppliers } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import { addToPlan, createPoFromPlans } from "../actions";

type Plan = { id: string; product_id: string; quantity: number; po_id: string | null; purchase_orders: { status: string } | null };
const incomingStatus = ["nhap", "da_dat", "dang_ve", "thong_quan"];

// Kế hoạch nhập hàng: Đề xuất = (tồn tối thiểu × 2) − tồn kho − hàng đang về (dòng đã có PO chưa nhận) − đã đưa vào KH
export default async function ImportPlanPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const { level } = await requireModule("xnk");
  const supabase = await createClient();
  const [stock, suppliers, { data: pl }] = await Promise.all([
    loadStock(dayKey(new Date())).catch(() => []),
    loadSuppliers().catch(() => []),
    supabase.from("import_plans").select("id, product_id, quantity, po_id, purchase_orders(status)").limit(5000),
  ]);
  const plans = (pl ?? []) as unknown as Plan[];
  const sum = (f: (p: Plan) => boolean) => plans.filter(f).reduce((m, p) => m.set(p.product_id, (m.get(p.product_id) ?? 0) + Number(p.quantity)), new Map<string, number>());
  const incoming = sum((p) => !!p.po_id && incomingStatus.includes(p.purchase_orders?.status ?? ""));
  const planned = sum((p) => !p.po_id);
  const suggest = stock.filter((i) => i.min_stock > 0 && i.kind !== "dich_vu")
    .map((i) => ({ ...i, incoming: incoming.get(i.id) ?? 0, planned: planned.get(i.id) ?? 0, suggest: Math.max(0, i.min_stock * 2 - i.qty - (incoming.get(i.id) ?? 0) - (planned.get(i.id) ?? 0)) }))
    .filter((i) => i.suggest > 0);
  const supName = new Map(suppliers.map((s) => [s.id, s.name]));
  const itemSup = new Map(stock.map((i) => [i.id, i.supplier_id]));
  const open = plans.filter((p) => !p.po_id);
  const groups = [...open.reduce((m, p) => { const k = itemSup.get(p.product_id) ?? ""; return m.set(k, [...(m.get(k) ?? []), p.id]); }, new Map<string, string[]>())];

  const above = (
    <div className="grid lg:grid-cols-2 gap-4 mb-4">
      <Card title={`Đề xuất nhập (${suggest.length})`} icon={Lightbulb}>
        <p className="text-xs text-muted mb-2">Đề xuất = (tồn tối thiểu × 2) − tồn kho − hàng đang về − đã đưa vào kế hoạch. Đặt tồn tối thiểu ở Kho › Tồn kho › Định mức.</p>
        <DataTable rows={suggest} empty="Không có mặt hàng cần nhập thêm"
          columns={[
            { header: "Mặt hàng", cell: (i) => <><span className="block font-semibold">{i.name}</span><span className="font-mono text-xs text-muted">{i.code}{i.supplier_id && ` · ${supName.get(i.supplier_id) ?? ""}`}</span></> },
            { header: "Tồn / tối thiểu", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (i) => `${fmtQty(i.qty)} / ${fmtQty(i.min_stock)}` },
            { header: "Đang về", label: true, className: "text-right tabular-nums", cell: (i) => fmtQty(i.incoming) },
            { header: "Đề xuất", label: true, className: "text-right tabular-nums font-semibold", cell: (i) => `${fmtQty(i.suggest)} ${i.unit}` },
            ...(level >= 2 ? [{ header: "Thao tác", cell: (i: (typeof suggest)[number]) => <ActionButton action={addToPlan.bind(null, i.id, i.suggest)} done="Đã đưa vào kế hoạch"><ListPlus className="w-4 h-4" />Đưa vào KH</ActionButton> }] : []),
          ]} />
      </Card>
      <Card title={`Chờ tạo PO (${open.length} dòng)`} icon={FilePlus2}>
        {!groups.length ? <p className="text-sm text-muted">Mọi dòng kế hoạch đã thuộc PO</p> : (
          <ul className="space-y-2">
            {groups.map(([sup, ids]) => (
              <li key={sup} className="flex items-center justify-between gap-3 text-sm">
                <span><b>{sup ? supName.get(sup) ?? "Nhà cung cấp" : "Chưa gán nhà cung cấp"}</b> · {ids.length} dòng</span>
                {level >= 2 && <ActionButton action={createPoFromPlans.bind(null, sup || null, ids)} className="btn-primary" done="Đã tạo PO nháp"><FilePlus2 className="w-4 h-4" />Tạo PO</ActionButton>}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted mt-3"><Link href="/xnk" className="text-primary">Xem đơn hàng nhập (PO)</Link></p>
      </Card>
    </div>
  );

  return <RecordPage res="import_plans" title="Kế hoạch nhập hàng" params={params} path="/xnk/ke-hoach" above={above}
    extraFilter={params.po ? (q) => q.eq("po_id", params.po) : undefined} />;
}
