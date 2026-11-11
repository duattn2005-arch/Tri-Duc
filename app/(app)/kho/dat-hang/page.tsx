import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, FilePlus2, Phone, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, DataTable, Empty, Pill } from "@/components/ui";
import { canStock, getProfile } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { fmtVND } from "@/lib/sales";
import { daysLeftLabel, daysLeftStyle, fmtQty, loadStock, loadSuppliers } from "@/lib/stock";

// Mặt hàng dưới tồn tối thiểu, tách riêng theo nhà cung cấp; mỗi nhóm lập phiếu nhập điền sẵn số cần đặt
export default async function ReorderPage() {
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const today = dayKey(new Date());
  const [stock, suppliers] = await Promise.all([loadStock(today), loadSuppliers()]);
  const low = stock.filter((i) => i.below).sort((a, b) => (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));
  const groups = [...suppliers.map((s) => ({ s, items: low.filter((i) => i.supplier_id === s.id) })), { s: null, items: low.filter((i) => !suppliers.some((s) => s.id === i.supplier_id)) }]
    .filter((g) => g.items.length);
  const cost = low.reduce((s, i) => s + i.need * i.cost, 0);

  return (
    <>
      <PageHeader title="Cảnh báo & đặt hàng" subtitle="Đề nghị đặt hàng tách riêng cho từng nhà cung cấp; số cần đặt = tồn tối thiểu − tồn hiện tại" />
      <section className={`card p-4 mb-4 flex items-center gap-3 ${low.length ? "border-danger/30 bg-danger-soft" : ""}`}>
        <span className={`icon-tile w-11 h-11 ${low.length ? "text-danger" : "text-emerald-600"}`}>{low.length ? <TriangleAlert className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}</span>
        <div>
          <p className="text-lg font-bold">{low.length ? `${low.length} mã dưới tồn tối thiểu` : "Không có mã nào dưới tồn tối thiểu"}</p>
          <p className="text-sm text-muted">{low.length ? <>{groups.length} nhà cung cấp · đặt hết cần khoảng <b className="text-fg">{fmtVND(cost)}</b> (giá vốn)</> : "Đặt tồn tối thiểu cho từng mặt hàng ở trang Tồn kho để nhận cảnh báo."}</p>
        </div>
      </section>
      {!low.length && <Empty bare>Kho đang đủ hàng</Empty>}
      <div className="space-y-4">
        {groups.map(({ s, items }) => (
          <Card
            key={s?.id ?? "none"}
            title={<span>{s ? s.name : "Chưa gán nhà cung cấp"}{s && <span className="block text-xs font-normal text-muted">{s.code}{s.contact_name && ` · Liên hệ: ${s.contact_name}`}{s.phone && <> · <a href={`tel:${s.phone}`} className="text-primary inline-flex items-center gap-1"><Phone className="w-3 h-3" />{s.phone}</a></>}</span>}</span>}
            action={s && <Link href={`/kho/lap-phieu?loai=nhap&ncc=${s.id}&hang=${items.map((i) => `${i.id}:${i.need}`).join(",")}`} className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập phiếu nhập</Link>}
          >
            {!s && <p className="text-xs text-muted mb-2">Gán nhà cung cấp cho các mã này bằng nút Định mức ở trang <Link href="/kho/ton-kho?duoi=1" className="text-primary underline">Tồn kho</Link>.</p>}
            <DataTable
              rows={items}
              columns={[
                { header: "Mặt hàng", cell: (i) => <span><span className="block font-semibold leading-snug">{i.name}</span><span className="font-mono text-xs text-primary-strong">{i.code}</span> <span className="text-xs text-muted">· {i.unit}</span></span> },
                { header: "Tồn hiện tại", label: true, className: "text-right tabular-nums", cell: (i) => <b className="text-danger">{fmtQty(i.qty)}</b> },
                { header: "Tồn tối thiểu", label: true, className: "text-right tabular-nums", cell: (i) => fmtQty(i.min_stock) },
                { header: "Cần đặt thêm", label: true, className: "text-right", cell: (i) => <span className="inline-flex min-w-8 justify-center rounded-full bg-amber-100 text-amber-800 font-bold px-2 tabular-nums">{fmtQty(i.need)}</span> },
                { header: "Thành tiền ước tính", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (i) => fmtVND(i.need * i.cost) },
                { header: "Dự kiến hết", mobile: "badge", cell: (i) => <Pill className={daysLeftStyle(i)}>{daysLeftLabel(i)}</Pill> },
              ]}
            />
          </Card>
        ))}
      </div>
    </>
  );
}
