import Link from "next/link";
import { redirect } from "next/navigation";
import { FilePlus2, Settings2 } from "lucide-react";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm, Modal } from "@/components/forms";
import { DataTable, Pill } from "@/components/ui";
import { canStock, getProfile, isStockKeeper } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { fmtVND, productKindLabel } from "@/lib/sales";
import { daysLeftLabel, daysLeftStyle, fmtQty, loadStock, loadSuppliers, monthEnd, monthStart, type StockItem } from "@/lib/stock";
import { ExportExcel } from "../../bao-cao-kinh-doanh/ExportExcel";
import { saveStockSetting } from "../actions";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

export default async function StockPage({ searchParams }: { searchParams: Promise<{ q?: string; nhom?: string; duoi?: string; thang?: string }> }) {
  const { q, nhom, duoi, thang } = await searchParams;
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const keeper = isStockKeeper(profile.role);
  const today = dayKey(new Date());
  const ym = thang && /^\d{4}-\d{2}$/.test(thang) && thang <= today.slice(0, 7) ? thang : today.slice(0, 7);
  const end = ym === today.slice(0, 7) ? today : monthEnd(ym);
  const [all, suppliers] = await Promise.all([loadStock(monthStart(ym), end), loadSuppliers()]);
  const term = q ? fold(q) : "";
  const rows = all.filter((i) =>
    (!term || fold(`${i.code} ${i.name}`).includes(term)) && (!nhom || i.kind === nhom) && (duoi !== "1" || i.below) && (i.active || i.qty || i.qty_in || i.qty_out));

  return (
    <>
      <PageHeader
        title="Tồn kho"
        subtitle={`Tồn đầu kỳ + nhập − xuất tháng ${ym.slice(5)}/${ym.slice(0, 4)}, kèm dự báo ngày hết hàng theo tốc độ xuất 90 ngày`}
        actions={<>
          <ExportExcel
            fileName={`Ton-kho-${ym}.xlsx`}
            header={["Mã hàng", "Tên hàng", "ĐVT", "Nhóm", "Tồn đầu kỳ", "Tổng nhập", "Tổng xuất", "Tồn cuối kỳ", "Tồn tối thiểu", "Giá vốn", "Giá trị tồn", "Dự kiến hết"]}
            rows={rows.map((i) => [i.code, i.name, i.unit, productKindLabel[i.kind] ?? i.kind, i.opening, i.qty_in, i.qty_out, i.qty, i.min_stock, i.cost, Math.round(i.value), daysLeftLabel(i)])}
          />
          <Link href="/kho/lap-phieu" className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập phiếu</Link>
        </>}
      />
      <ListToolbar
        search="Gõ mã hoặc tên hàng…"
        active={(nhom ? 1 : 0) + (duoi === "1" ? 1 : 0) + (thang ? 1 : 0)}
        filters={<>
          <label className="block"><span className="label">Tháng</span><input type="month" name="thang" defaultValue={ym} max={today.slice(0, 7)} className="input" /></label>
          <label className="block"><span className="label">Nhóm hàng</span>
            <select name="nhom" defaultValue={nhom ?? ""} className="input"><option value="">Tất cả nhóm</option>{["thiet_bi", "linh_kien", "vat_tu"].map((k) => <option key={k} value={k}>{productKindLabel[k]}</option>)}</select>
          </label>
          <label className="block"><span className="label">Tồn tối thiểu</span>
            <select name="duoi" defaultValue={duoi ?? ""} className="input"><option value="">Tất cả mặt hàng</option><option value="1">Chỉ mã dưới tồn tối thiểu</option></select>
          </label>
        </>}
      />
      <p className="text-xs text-muted mb-2">Hiển thị <b className="text-fg">{rows.length}</b> / {all.length} mã · Giá trị tồn <b className="text-fg">{fmtVND(rows.reduce((s, i) => s + i.value, 0))}</b></p>
      <DataTable
        rows={rows}
        empty={all.length ? "Không có mặt hàng phù hợp" : "Chưa có hàng hóa. Thêm ở mục Hàng hóa & dịch vụ."}
        columns={[
          { header: "Mặt hàng", cell: (i) => <span><span className="block font-semibold leading-snug">{i.name}</span><span className="font-mono text-xs text-primary-strong">{i.code}</span> <span className="text-xs text-muted">· {i.unit} · {productKindLabel[i.kind]}</span></span> },
          { header: "Tồn đầu kỳ", label: true, className: "text-right tabular-nums", cell: (i) => fmtQty(i.opening) },
          { header: "Tổng nhập", label: true, className: "text-right tabular-nums", cell: (i) => fmtQty(i.qty_in) },
          { header: "Tổng xuất", label: true, className: "text-right tabular-nums", cell: (i) => fmtQty(i.qty_out) },
          { header: "Tồn hiện tại", label: true, className: "text-right", cell: (i) => <Level i={i} /> },
          { header: "Tồn tối thiểu", label: true, className: "text-right tabular-nums", cell: (i) => (i.min_stock ? fmtQty(i.min_stock) : <span className="text-subtle">—</span>) },
          { header: "Giá trị tồn", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (i) => fmtVND(i.value) },
          { header: "Dự kiến hết", mobile: "badge", cell: (i) => <Pill className={daysLeftStyle(i)}>{daysLeftLabel(i)}</Pill> },
          ...(keeper ? [{ header: "Thao tác", cell: (i: StockItem) => (
            <Modal title={`Định mức · ${i.code}`} triggerClassName="btn-outline px-2.5" label="Định mức" trigger={<><Settings2 className="w-4 h-4" /><span className="lg:sr-only">Định mức</span></>}>
              <ActionForm action={saveStockSetting.bind(null, i.id)}>
                <p className="text-sm text-muted">{i.name}</p>
                <label className="block"><span className="label">Tồn tối thiểu ({i.unit})</span><input name="min_stock" defaultValue={i.min_stock || ""} inputMode="decimal" className="input text-right" placeholder="0 = không cảnh báo" /></label>
                <label className="block"><span className="label">Nhà cung cấp thường mua</span>
                  <select name="supplier_id" defaultValue={i.supplier_id ?? ""} className="input"><option value="">— Chưa chọn —</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}</select>
                </label>
              </ActionForm>
            </Modal>
          ) }] : []),
        ]}
      />
      {suppliers.length === 0 && keeper && <p className="text-xs text-muted mt-3">Chưa có nhà cung cấp: thêm ở <Link href="/kho/nha-cung-cap" className="text-primary underline">Nhà cung cấp</Link> để gom đề nghị đặt hàng theo từng nơi mua.</p>}
    </>
  );
}

// Số tồn + thanh mức so với định mức (đỏ khi dưới tồn tối thiểu)
function Level({ i }: { i: StockItem }) {
  const pct = i.min_stock ? Math.min(100, (Math.max(i.qty, 0) / (i.min_stock * 2)) * 100) : 100;
  return (
    <span className="inline-flex flex-col items-end gap-1 min-w-16">
      <b className={`tabular-nums ${i.below ? "text-danger" : ""}`}>{fmtQty(i.qty)}</b>
      {i.min_stock > 0 && <span className="w-16 h-1.5 rounded-full bg-soft overflow-hidden"><span className={`block h-full rounded-full ${i.below ? "bg-danger" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} /></span>}
    </span>
  );
}
