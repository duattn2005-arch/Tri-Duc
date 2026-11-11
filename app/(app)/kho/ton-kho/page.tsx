import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownToLine, ArrowUpFromLine, Boxes, CalendarClock, ChartColumn, FilePlus2, PackageCheck, PackageX, PieChart, Settings2, TriangleAlert, Wallet, X } from "lucide-react";
import { brand } from "@/config/brand";
import { PrintPreview } from "@/components/PrintPreview";
import { HeroBanner, MiniStat, StatTile } from "@/components/StatTiles";
import { GroupDonut, InOutChart } from "../Charts";
import { createClient } from "@/lib/supabase/server";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm, Modal } from "@/components/forms";
import { Card, DataTable, Pill } from "@/components/ui";
import { canStock, getProfile, isStockKeeper } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { fmtVND, productKindLabel } from "@/lib/sales";
import { daysLeftLabel, daysLeftStyle, expiryState, fmtQty, loadLots, loadStock, loadSuppliers, loadWarehouses, monthEnd, monthStart, type Lot, type StockItem } from "@/lib/stock";
import { ExportExcel } from "../../bao-cao-kinh-doanh/ExportExcel";
import { saveStockSetting } from "../actions";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

type Params = { q?: string; nhom?: string; duoi?: string; thang?: string; xem?: string; kho?: string; tinh_trang?: string };

export default async function StockPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const { q, nhom, duoi, thang, xem, kho, tinh_trang } = params;
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const keeper = isStockKeeper(profile.role);
  const today = dayKey(new Date());
  const ym = thang && /^\d{4}-\d{2}$/.test(thang) && thang <= today.slice(0, 7) ? thang : today.slice(0, 7);
  const end = ym === today.slice(0, 7) ? today : monthEnd(ym);
  const [y, m] = ym.split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 12 + i, 1));
    return { key: d.toISOString().slice(0, 7), label: `T${d.getUTCMonth() + 1}` };
  });
  const supabase = await createClient();
  const [all, suppliers, warehouses, lots, { data: monthly }] = await Promise.all([
    loadStock(monthStart(ym), end), loadSuppliers(), loadWarehouses(), loadLots(),
    supabase.rpc("stock_monthly", { p_from: `${months[0].key}-01` }),
  ]);
  const term = q ? fold(q) : "";
  if (xem === "lo") return <LotView all={all} lots={lots} warehouses={warehouses} term={term} kho={kho} nhom={nhom} today={today} />;
  const het = tinh_trang === "het";
  const rows = all.filter((i) =>
    (!term || fold(`${i.code} ${i.name}`).includes(term)) && (!nhom || i.kind === nhom) && (duoi !== "1" || i.below) && (!het || i.qty <= 0) && (i.active || i.qty || i.qty_in || i.qty_out));

  // Số trên thẻ: toàn bộ mã của tháng, không theo bộ lọc
  const base = all.filter((i) => i.active || i.qty || i.qty_in || i.qty_out);
  const enough = base.filter((i) => i.qty > 0 && !i.below).length;
  const below = base.filter((i) => i.below).length;
  const out = base.filter((i) => i.qty <= 0).length;
  const mv = new Map(((monthly ?? []) as { month: string; in_value: number; out_value: number }[]).map((r) => [r.month, r]));
  const mon = mv.get(ym);
  const chart = months.map((x) => ({ label: x.label, in: Number(mv.get(x.key)?.in_value ?? 0), out: Number(mv.get(x.key)?.out_value ?? 0) }));
  const groups = ["thiet_bi", "linh_kien", "vat_tu"].map((k) => ({ label: productKindLabel[k], value: base.filter((i) => i.kind === k).reduce((s, i) => s + i.value, 0) }));
  const totalValue = base.reduce((s, i) => s + i.value, 0);
  const soon = new Date(Date.parse(today) + 90 * 864e5).toISOString().slice(0, 10);
  const dated = lots.filter((l) => l.expiry_date);
  const expiring = dated.filter((l) => l.expiry_date! >= today && l.expiry_date! < soon).length;
  const expired = dated.filter((l) => l.expiry_date! < today).length;
  const mm = `${ym.slice(5)}/${ym.slice(0, 4)}`;

  // Link giữ các tham số đang có, đổi/bỏ một vài tham số
  const link = (patch: Partial<Params>) => {
    const sp = new URLSearchParams(Object.entries({ ...params, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/kho/ton-kho${sp.size ? `?${sp}` : ""}`;
  };
  const chips = [
    q && { label: `Tìm: ${q}`, href: link({ q: undefined }) },
    thang && { label: `Tháng ${mm}`, href: link({ thang: undefined }) },
    nhom && { label: productKindLabel[nhom] ?? nhom, href: link({ nhom: undefined }) },
    duoi === "1" && { label: "Dưới tồn tối thiểu", href: link({ duoi: undefined }) },
    het && { label: "Đã hết hàng", href: link({ tinh_trang: undefined }) },
  ].filter(Boolean) as { label: string; href: string }[];

  const header = ["Mã hàng", "Tên hàng", "ĐVT", "Nhóm", "Tồn đầu kỳ", "Tổng nhập", "Tổng xuất", "Tồn cuối kỳ", "Tồn tối thiểu", "Giá vốn", "Giá trị tồn", "Dự kiến hết"];
  const table = rows.map((i) => [i.code, i.name, i.unit, productKindLabel[i.kind] ?? i.kind, i.opening, i.qty_in, i.qty_out, i.qty, i.min_stock, i.cost, Math.round(i.value), daysLeftLabel(i)]);

  return (
    <>
      <PageHeader
        title="Tồn kho"
        subtitle={`Tồn đầu kỳ + nhập − xuất tháng ${mm}, kèm dự báo ngày hết hàng theo tốc độ xuất 90 ngày`}
        actions={<>
          <PrintPreview title="Báo cáo tồn kho" subtitle={`Tháng ${mm}`} header={header} rows={table} fileName={`Ton-kho-${ym}`} />
          <ExportExcel fileName={`Ton-kho-${ym}.xlsx`} header={header} rows={table} />
          <Link href="/kho/lap-phieu" className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập phiếu</Link>
        </>}
      />
      <HeroBanner
        title={brand.companyName}
        badge="KHO"
        sub={<>Tồn kho tháng <b className="text-white">{mm}</b> · {base.length} mã hàng · {warehouses.length || 1} kho</>}
        statLabel="Giá trị tồn"
        statValue={fmtVND(totalValue)}
        statNote={`${below + out} mã cần đặt thêm`}
        percent={base.length ? Math.round((enough / base.length) * 100) : 0}
        percentLabel="đủ hàng"
      />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mb-3 sm:mb-4">
        <StatTile label="Tổng mã hàng" value={base.length} note={`Tháng ${mm}`} icon={Boxes} tone="from-cyan-600 to-sky-500" href={link({ duoi: undefined, tinh_trang: undefined })} />
        <StatTile label="Còn đủ hàng" value={enough} note={base.length ? `${Math.round((enough / base.length) * 100)}% số mã` : "Chưa có mã hàng"} icon={PackageCheck} tone="from-emerald-600 to-teal-500" />
        <StatTile label="Dưới tồn tối thiểu" value={below} note={below ? "Cần đặt thêm hàng" : "Không có mã nào dưới mức"} icon={TriangleAlert} tone="from-amber-500 to-orange-500" href={link({ duoi: "1", tinh_trang: undefined })} />
        <StatTile label="Đã hết" value={out} note={out ? "Tồn = 0" : "Không có mã nào hết hàng"} icon={PackageX} tone="from-rose-600 to-pink-500" href={link({ tinh_trang: "het", duoi: undefined })} />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MiniStat label="Giá trị tồn" value={fmtVND(totalValue)} note="Theo giá vốn bình quân" icon={Wallet} tone="primary" />
        {mon && <MiniStat label="Tổng nhập tháng" value={fmtVND(Number(mon.in_value))} note={`${base.filter((i) => i.qty_in > 0).length} mã có nhập`} icon={ArrowDownToLine} tone="emerald" href="/kho/phieu" />}
        {mon && <MiniStat label="Tổng xuất tháng" value={fmtVND(Number(mon.out_value))} note={`${base.filter((i) => i.qty_out > 0).length} mã có xuất`} icon={ArrowUpFromLine} tone="sky" href="/kho/phieu" />}
        {dated.length > 0 && <MiniStat label="Lô sắp hết hạn" value={expiring} note={expired ? `Dưới 90 ngày · ${expired} lô đã hết hạn` : "Còn dưới 90 ngày"} icon={CalendarClock} tone="rose" href="/kho/ton-kho?xem=lo" alert={expiring + expired > 0} />}
      </div>
      <div className="grid lg:grid-cols-3 gap-4 mb-4">
        <Card title="Giá trị nhập – xuất 12 tháng" icon={ChartColumn} className="lg:col-span-2"><InOutChart months={chart} /></Card>
        <Card title="Tồn kho theo nhóm hàng" icon={PieChart}><GroupDonut groups={groups} /></Card>
      </div>
      <ViewTabs lot={false} />
      <ListToolbar
        search="Gõ mã hoặc tên hàng…"
        active={(nhom ? 1 : 0) + (duoi === "1" ? 1 : 0) + (thang ? 1 : 0) + (het ? 1 : 0)}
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
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="text-xs text-muted">Đang lọc:</span>
          {chips.map((c) => (
            <Link key={c.label} href={c.href} className="inline-flex items-center gap-1 min-h-11 lg:min-h-9 px-3 rounded-full bg-primary-soft text-primary-strong text-xs font-semibold hover:brightness-95" aria-label={`Bỏ lọc ${c.label}`}>
              {c.label}<X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          ))}
        </div>
      )}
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
function LotView({ all, lots, warehouses, term, kho, nhom, today }: { all: StockItem[]; lots: Lot[]; warehouses: Awaited<ReturnType<typeof loadWarehouses>>; term: string; kho?: string; nhom?: string; today: string }) {
  const items = new Map(all.map((i) => [i.id, i]));
  const whs = new Map(warehouses.map((w) => [w.id, w]));
  const rows = lots.flatMap((l) => {
    const it = items.get(l.item_id);
    if (!it || (kho && l.warehouse_id !== kho) || (nhom && it.kind !== nhom) || (term && !fold(`${it.code} ${it.name} ${l.lot_no} ${l.serial}`).includes(term))) return [];
    return [{ ...l, id: `${l.item_id}|${l.warehouse_id}|${l.lot_no}|${l.serial}`, it, wh: whs.get(l.warehouse_id), exp: expiryState(l.expiry_date, today) }];
  });
  const expired = rows.filter((r) => r.expiry_date && r.expiry_date < today).length;
  const lotHeader = ["Kho", "Mã hàng", "Tên hàng", "ĐVT", "Số lô", "Hạn sử dụng", "Serial", "Tồn"];
  const lotRows = rows.map((r) => [r.wh?.name ?? "", r.it.code, r.it.name, r.it.unit, r.lot_no, r.expiry_date ? r.expiry_date.split("-").reverse().join("/") : "", r.serial, r.qty]);
  return (
    <>
      <PageHeader
        title="Tồn kho"
        subtitle="Tồn từng lô / serial theo kho; lô hết hạn sớm nhất ở trên (FEFO)"
        actions={<>
          <PrintPreview title="Tồn kho theo lô" subtitle={`Đến ngày ${today.split("-").reverse().join("/")}`} header={lotHeader} rows={lotRows} fileName={`Ton-kho-theo-lo-${today}`} />
          <ExportExcel fileName={`Ton-kho-theo-lo-${today}.xlsx`} header={lotHeader} rows={lotRows} />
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
