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
import { daysLeftLabel, daysLeftStyle, expiryState, fmtQty, loadLots, loadStock, loadSuppliers, loadWarehouses, monthEnd, monthStart, type StockItem } from "@/lib/stock";
import { ExportExcel } from "../../bao-cao-kinh-doanh/ExportExcel";
import { saveStockSetting } from "../actions";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

export default async function StockPage({ searchParams }: { searchParams: Promise<{ q?: string; nhom?: string; duoi?: string; thang?: string; xem?: string; kho?: string }> }) {
  const { q, nhom, duoi, thang, xem, kho } = await searchParams;
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const keeper = isStockKeeper(profile.role);
  const today = dayKey(new Date());
  const ym = thang && /^\d{4}-\d{2}$/.test(thang) && thang <= today.slice(0, 7) ? thang : today.slice(0, 7);
  const end = ym === today.slice(0, 7) ? today : monthEnd(ym);
  const [all, suppliers, warehouses] = await Promise.all([loadStock(monthStart(ym), end), loadSuppliers(), loadWarehouses()]);
  const term = q ? fold(q) : "";
  if (xem === "lo") return <LotView all={all} warehouses={warehouses} term={term} kho={kho} nhom={nhom} today={today} />;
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
      <ViewTabs lot={false} />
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
                <label className="block"><span className="label">Kho mặc định</span>
                  <select name="warehouse_id" defaultValue={i.warehouse_id ?? ""} className="input"><option value="">— Kho linh kiện —</option>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} · {w.name}</option>)}</select>
                </label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="track_lot" defaultChecked={i.track_lot} className="w-4 h-4" />Quản lý theo số lô + hạn sử dụng (hóa chất)</label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="track_serial" defaultChecked={i.track_serial} className="w-4 h-4" />Quản lý theo số serial (máy móc)</label>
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

function ViewTabs({ lot }: { lot: boolean }) {
  const cls = (on: boolean) => `px-3.5 py-2 rounded-lg text-sm font-semibold text-center whitespace-nowrap ${on ? "bg-primary text-white shadow-sm" : "text-muted hover:text-fg"}`;
  return (
    <nav className="grid sm:inline-grid w-full sm:w-auto grid-cols-2 gap-1 p-1 mb-3 rounded-xl bg-soft border border-line" aria-label="Kiểu xem tồn kho">
      <Link href="/kho/ton-kho" className={cls(!lot)} aria-current={!lot ? "page" : undefined}>Theo mặt hàng</Link>
      <Link href="/kho/ton-kho?xem=lo" className={cls(lot)} aria-current={lot ? "page" : undefined}>Theo kho / lô</Link>
    </nav>
  );
}

// Tồn từng lô / serial theo kho, kèm cảnh báo hạn dùng
async function LotView({ all, warehouses, term, kho, nhom, today }: { all: StockItem[]; warehouses: Awaited<ReturnType<typeof loadWarehouses>>; term: string; kho?: string; nhom?: string; today: string }) {
  const lots = await loadLots();
  const items = new Map(all.map((i) => [i.id, i]));
  const whs = new Map(warehouses.map((w) => [w.id, w]));
  const rows = lots.flatMap((l) => {
    const it = items.get(l.item_id);
    if (!it || (kho && l.warehouse_id !== kho) || (nhom && it.kind !== nhom) || (term && !fold(`${it.code} ${it.name} ${l.lot_no} ${l.serial}`).includes(term))) return [];
    return [{ ...l, id: `${l.item_id}|${l.warehouse_id}|${l.lot_no}|${l.serial}`, it, wh: whs.get(l.warehouse_id), exp: expiryState(l.expiry_date, today) }];
  });
  const expired = rows.filter((r) => r.expiry_date && r.expiry_date < today).length;
  return (
    <>
      <PageHeader
        title="Tồn kho"
        subtitle="Tồn từng lô / serial theo kho; lô hết hạn sớm nhất ở trên (FEFO)"
        actions={<>
          <ExportExcel
            fileName={`Ton-kho-theo-lo-${today}.xlsx`}
            header={["Kho", "Mã hàng", "Tên hàng", "ĐVT", "Số lô", "Hạn sử dụng", "Serial", "Tồn"]}
            rows={rows.map((r) => [r.wh?.name ?? "", r.it.code, r.it.name, r.it.unit, r.lot_no, r.expiry_date ?? "", r.serial, r.qty])}
          />
          <Link href="/kho/lap-phieu" className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập phiếu</Link>
        </>}
      />
      <ViewTabs lot />
      <ListToolbar
        search="Gõ mã hàng, tên, số lô hoặc serial…"
        active={(kho ? 1 : 0) + (nhom ? 1 : 0)}
        filters={<>
          <label className="block"><span className="label">Kho</span>
            <select name="kho" defaultValue={kho ?? ""} className="input"><option value="">Tất cả kho</option>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} · {w.name}</option>)}</select>
          </label>
          <label className="block"><span className="label">Nhóm hàng</span>
            <select name="nhom" defaultValue={nhom ?? ""} className="input"><option value="">Tất cả nhóm</option>{["thiet_bi", "linh_kien", "vat_tu"].map((k) => <option key={k} value={k}>{productKindLabel[k]}</option>)}</select>
          </label>
        </>}
      />
      <p className="text-xs text-muted mb-2">Hiển thị <b className="text-fg">{rows.length}</b> lô/serial còn tồn{expired > 0 && <> · <b className="text-danger">{expired} lô đã hết hạn</b></>}</p>
      <DataTable
        rows={rows}
        empty="Không có lô nào còn tồn"
        columns={[
          { header: "Mặt hàng", cell: (r) => <span><span className="block font-semibold leading-snug">{r.it.name}</span><span className="font-mono text-xs text-primary-strong">{r.it.code}</span> <span className="text-xs text-muted">· {r.it.unit}</span></span> },
          { header: "Kho", label: true, cell: (r) => r.wh?.name ?? "—" },
          { header: "Lô / Serial", label: true, cell: (r) => <span className="font-mono text-sm">{[r.lot_no && `Lô ${r.lot_no}`, r.serial && `SN ${r.serial}`].filter(Boolean).join(" · ") || <span className="text-subtle">—</span>}</span> },
          { header: "Hạn sử dụng", mobile: "badge", cell: (r) => (r.exp ? <Pill className={r.exp.className}>{r.exp.label}</Pill> : <span className="text-subtle">—</span>) },
          { header: "Tồn", label: true, className: "text-right tabular-nums font-semibold", cell: (r) => fmtQty(r.qty) },
        ]}
      />
    </>
  );
}
