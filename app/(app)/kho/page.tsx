import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, Boxes, CalendarClock, ChartColumn, Files, PackageCheck, PackageX, PieChart, ShoppingCart, TrendingUp, Truck, TriangleAlert, Wallet, Warehouse } from "lucide-react";
import { brand } from "@/config/brand";
import { PageHeader } from "@/components/PageHeader";
import { PrintPreview } from "@/components/PrintPreview";
import { HeroBanner, MiniStat, StatTile } from "@/components/StatTiles";
import { Card, DataTable, Empty, Pill } from "@/components/ui";
import { hrefWith } from "@/components/FilterChips";
import { productImage } from "@/lib/catalog";
import { canStock, getProfile } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { fmtShortVND, fmtVND, productKindLabel } from "@/lib/sales";
import { daysLeftLabel, daysLeftStyle, fmtQty, loadLots, loadStock, loadSuppliers, loadWarehouses, monthStart } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "../bao-cao-kinh-doanh/ExportExcel";
import { GroupDonut, InOutChart } from "./Charts";

type HsdKey = "het" | "3" | "6" | "12";
const hsdLabel: Record<HsdKey, string> = { het: "Lô đã hết hạn", "3": "Hạn dùng dưới 3 tháng", "6": "Hạn dùng dưới 6 tháng", "12": "Hạn dùng dưới 12 tháng" };
const hsdTone = { het: "rose", "3": "rose", "6": "amber", "12": "sky" } as const;
const hsdRow: Record<HsdKey, string> = { het: "border-rose-600 bg-rose-50 dark:bg-rose-500/10", "3": "border-rose-400 bg-rose-50/60 dark:bg-rose-500/10", "6": "border-orange-500 bg-orange-50 dark:bg-orange-500/10", "12": "border-amber-400 bg-amber-50 dark:bg-amber-500/10" };
const hsdPill: Record<HsdKey, string> = { het: "bg-rose-600 text-white border-rose-600", "3": "bg-rose-50 text-rose-700 border-rose-200", "6": "bg-orange-50 text-orange-700 border-orange-200", "12": "bg-amber-50 text-amber-800 border-amber-200" };
const dmy = (s: string | null) => (s ? s.split("-").reverse().join("/") : "—");

function ItemImg({ src }: { src?: string | null }) {
  return (
    <span className="w-11 h-11 rounded-xl bg-white border border-line flex items-center justify-center overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" loading="lazy" className="w-full h-full object-contain p-1" /> : <Boxes className="w-5 h-5 text-subtle" />}
    </span>
  );
}

// Bảng điều khiển kho: bố cục theo mẫu TRÍ ĐỨC ONE (chọn kho, cảnh báo, tồn kho, lịch sử) + biểu đồ
export default async function StockDashboard({ searchParams }: { searchParams: Promise<{ kho?: string; q?: string; tu?: string; den?: string }> }) {
  const params = await searchParams;
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const today = dayKey(new Date());
  const ym = today.slice(0, 7);
  const [y, m] = ym.split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 12 + i, 1));
    return { key: d.toISOString().slice(0, 7), label: `T${d.getUTCMonth() + 1}` };
  });
  const supabase = await createClient();
  const [stock, lots, warehouses, suppliers, { data: monthly }, { count: docs }] = await Promise.all([
    loadStock(monthStart(ym), today), loadLots(), loadWarehouses(), loadSuppliers(),
    supabase.rpc("stock_monthly", { p_from: `${months[0].key}-01` }),
    supabase.from("stock_docs").select("id", { count: "exact", head: true }).gte("doc_date", monthStart(ym)),
  ]);
  const mv = new Map(((monthly ?? []) as { month: string; in_value: number; out_value: number }[]).map((r) => [r.month, r]));
  const chart = months.map((x) => ({ label: x.label, in: Number(mv.get(x.key)?.in_value ?? 0), out: Number(mv.get(x.key)?.out_value ?? 0) }));
  const mon = mv.get(ym);
  const base = stock.filter((i) => i.active || i.qty || i.qty_in || i.qty_out);
  const value = base.reduce((s, i) => s + i.value, 0);
  const enough = base.filter((i) => i.qty > 0 && !i.below).length;
  const low = base.filter((i) => i.below);
  const out = base.filter((i) => i.qty <= 0).length;
  const orderCost = low.reduce((s, i) => s + i.need * i.cost, 0);
  const groups = ["thiet_bi", "linh_kien", "vat_tu"].map((k) => ({ label: productKindLabel[k], value: base.filter((i) => i.kind === k).reduce((s, i) => s + i.value, 0) }));
  const cost = new Map(stock.map((i) => [i.id, i.cost]));
  const byWh = warehouses.map((w) => ({ label: w.name, value: lots.filter((l) => l.warehouse_id === w.id).reduce((s, l) => s + l.qty * (cost.get(l.item_id) ?? 0), 0) }));
  const d90 = new Date(Date.parse(today) + 90 * 864e5).toISOString().slice(0, 10);
  const dated = lots.filter((l) => l.expiry_date);
  const expiring = dated.filter((l) => l.expiry_date! < d90).length;
  // Sắp hết: dưới định mức hoặc dự kiến hết trong 30 ngày, gần hết nhất lên đầu
  const soon = base.filter((i) => i.below || (i.daysLeft != null && i.daysLeft < 30)).sort((a, b) => (a.qty <= 0 ? -1 : 0) - (b.qty <= 0 ? -1 : 0) || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9)).slice(0, 8);
  const top = base.filter((i) => i.qty_out > 0).map((i) => ({ ...i, outValue: i.qty_out * i.cost })).sort((a, b) => b.outValue - a.outValue).slice(0, 10);
  const maxTop = top[0]?.outValue || 1;
  const mm = `${m}/${y}`;
  const pct = base.length ? Math.round((enough / base.length) * 100) : 0;

  // Khối theo mẫu TRÍ ĐỨC ONE: chọn kho → cảnh báo HSD/định mức, bảng tồn đủ cột, lịch sử nhập/xuất
  const kho = params.kho && warehouses.some((w) => w.id === params.kho) ? params.kho : undefined;
  const q = params.q?.trim();
  const tu = params.tu && /^\d{4}-\d{2}-\d{2}$/.test(params.tu) ? params.tu : monthStart(ym);
  const den = params.den && /^\d{4}-\d{2}-\d{2}$/.test(params.den) ? params.den : today;
  const whName = new Map(warehouses.map((w) => [w.id, w.name]));
  const itemById = new Map(stock.map((i) => [i.id, i]));
  const kLots = lots.filter((l) => !kho || l.warehouse_id === kho);
  const day = (n: number) => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);
  const [d180, d365] = [day(180), day(365)];
  const hsd = kLots.flatMap((l) => {
    const it = itemById.get(l.item_id);
    if (!it || !l.expiry_date || l.expiry_date >= d365) return [];
    const b = (l.expiry_date < today ? "het" : l.expiry_date < d90 ? "3" : l.expiry_date < d180 ? "6" : "12") as HsdKey;
    return [{ ...l, it, b, key: `${l.item_id}|${l.warehouse_id}|${l.lot_no}|${l.serial}` }];
  });
  const kQty = (id: string) => kLots.filter((l) => l.item_id === id).reduce((s, l) => s + l.qty, 0);
  const inKho = (i: (typeof base)[number]) => !kho || i.warehouse_id === kho || kLots.some((l) => l.item_id === i.id);
  const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
  const tonRows = base.filter((i) => inKho(i) && (!q || fold(`${i.code} ${i.name}`).includes(fold(q)))).map((i) => ({ ...i, q: kho ? kQty(i.id) : i.qty }));
  const lowList = tonRows.filter((i) => i.min_stock > 0 && i.q <= i.min_stock);
  const lotText = (id: string) => kLots.filter((l) => l.item_id === id && (l.lot_no || l.serial)).map((l) => l.serial ? `SN ${l.serial}` : `Lô ${l.lot_no}${l.expiry_date ? ` (${dmy(l.expiry_date)})` : ""}: ${fmtQty(l.qty)}`);
  const { data: imgs } = await supabase.from("product_services").select("id, products(image, brand)").not("product_id", "is", null).limit(1000);
  const img = new Map(((imgs ?? []) as unknown as { id: string; products: { image: string | null; brand: string } | null }[]).map((r) => [r.id, { src: r.products ? productImage(r.products) : null, brand: r.products?.brand ?? "" }]));
  const tonHeader = ["Mã", "Tên hàng", "Kho", "ĐVT", "Hãng", "Nhập", "Xuất", "Tồn", "Tồn tối thiểu", "Giá trị tồn", "Lô / HSD / Serial"];
  const tonTable = tonRows.map((i) => [i.code, i.name, whName.get(i.warehouse_id ?? "") ?? "", i.unit, img.get(i.id)?.brand ?? "", i.qty_in, i.qty_out, i.q, i.min_stock, Math.round(Math.max(i.q, 0) * i.cost), lotText(i.id).join("; ")]);

  // shortcut: tối đa 2000 dòng hàng trong khoảng ngày; dài hơn thì thu hẹp ngày
  let hq = supabase.from("stock_doc_items").select("id, quantity, unit_price, amount, lot_no, expiry_date, serial, product_services(code, name), stock_docs!inner(id, code, kind, doc_date, partner_name, suppliers(name), customers(name))")
    .gte("stock_docs.doc_date", tu).lte("stock_docs.doc_date", den).limit(2000);
  if (kho) hq = hq.eq("warehouse_id", kho);
  const { data: hist } = await hq;
  type HL = { id: string; quantity: number; unit_price: number; amount: number; lot_no: string; expiry_date: string | null; serial: string; product_services: { code: string; name: string } | null;
    stock_docs: { id: string; code: string; kind: "in" | "out"; doc_date: string; partner_name: string | null; suppliers: { name: string } | null; customers: { name: string } | null } };
  const history = ((hist ?? []) as unknown as HL[]).sort((a, b) => b.stock_docs.doc_date.localeCompare(a.stock_docs.doc_date) || b.stock_docs.code.localeCompare(a.stock_docs.code));
  const lsHeader = ["Ngày", "Số phiếu", "Loại", "Mã", "Tên hàng", "SL", "Đơn giá", "Thành tiền", "Số lô", "HSD", "Serial", "Nhà CC / Khách"];
  const lsTable = history.map((l) => [dmy(l.stock_docs.doc_date), l.stock_docs.code, l.stock_docs.kind === "in" ? "Nhập" : "Xuất", l.product_services?.code ?? "", l.product_services?.name ?? "", Number(l.quantity), Number(l.unit_price), Number(l.amount), l.lot_no, l.expiry_date ? dmy(l.expiry_date) : "", l.serial, l.stock_docs.suppliers?.name ?? l.stock_docs.customers?.name ?? l.stock_docs.partner_name ?? ""]);

  // Bản in / Excel: bảng tổng hợp chỉ số kho
  const header = ["Chỉ tiêu", "Giá trị", "Ghi chú"];
  const summary: (string | number)[][] = [
    ["Tổng mã hàng", base.length, `${warehouses.length} kho`],
    ["Mã còn đủ hàng", enough, `${pct}% số mã`],
    ["Mã dưới tồn tối thiểu", low.length, "Cần đặt thêm"],
    ["Mã đã hết (tồn = 0)", out, ""],
    ["Giá trị tồn (giá vốn)", Math.round(value), "VNĐ"],
    ["Giá trị nhập tháng " + mm, Math.round(Number(mon?.in_value ?? 0)), "VNĐ"],
    ["Giá trị xuất tháng " + mm, Math.round(Number(mon?.out_value ?? 0)), "VNĐ"],
    ["Số phiếu kho tháng " + mm, docs ?? 0, ""],
    ["Tiền đặt hàng ước tính", Math.round(orderCost), "VNĐ (giá vốn)"],
    ...(dated.length ? [["Lô hết hạn / còn dưới 90 ngày", expiring, ""]] : []),
    ...groups.map((g) => [`Giá trị tồn: ${g.label}`, Math.round(g.value), "VNĐ"]),
    ...top.map((i, n) => [`Top ${n + 1} xuất: ${i.code} ${i.name}`, Math.round(i.outValue), `${fmtQty(i.qty_out)} ${i.unit}`]),
  ];

  return (
    <>
      <PageHeader
        title="Bảng điều khiển kho"
        subtitle="Tồn kho, nhập – xuất, cảnh báo"
        actions={<>
          <PrintPreview title="Báo cáo tổng hợp kho" subtitle={`Tháng ${mm}`} header={header} rows={summary} fileName={`Tong-hop-kho-${ym}`} landscape={false} />
          <ExportExcel fileName={`Tong-hop-kho-${ym}.xlsx`} header={header} rows={summary} />
          <Link href="/kho/lap-phieu?loai=nhap" className="btn-primary"><ArrowDownToLine className="w-4 h-4" />Phiếu NHẬP kho</Link>
          <Link href="/kho/lap-phieu?loai=xuat" className="btn-outline"><ArrowUpFromLine className="w-4 h-4" />Phiếu XUẤT kho</Link>
          <Link href="/hang-hoa" className="btn-outline">＋ Thêm mặt hàng</Link>
          <Link href="/kho/phieu" className="btn-outline">Xuất file cho MISA</Link>
        </>}
      />
      <HeroBanner
        title={brand.companyName}
        badge="KHO"
        sub={<>Bảng điều khiển tháng <b className="text-white">{mm}</b> · {base.length} mã hàng · {warehouses.length} kho · {docs ?? 0} phiếu trong tháng</>}
        statLabel="Giá trị tồn"
        statValue={fmtVND(value)}
        statNote={`${low.length} mã cần đặt thêm`}
        percent={pct}
        percentLabel="đủ hàng"
      />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mb-3 sm:mb-4">
        <StatTile label="Tổng mã hàng" value={base.length} note={`${groups.filter((g) => g.value).length} nhóm hàng có tồn`} icon={Boxes} tone="from-cyan-600 to-sky-500" href="/kho/ton-kho" />
        <StatTile label="Còn đủ hàng" value={enough} note={`${pct}% số mã`} icon={PackageCheck} tone="from-emerald-600 to-teal-500" href="/kho/ton-kho" />
        <StatTile label="Dưới tồn tối thiểu" value={low.length} note={low.length ? "Bấm để xem đề nghị đặt hàng" : "Không có mã nào dưới mức"} icon={TriangleAlert} tone="from-amber-500 to-orange-500" href="/kho/dat-hang" />
        <StatTile label="Đã hết" value={out} note={out ? "Tồn = 0" : "Không có mã nào hết hàng"} icon={PackageX} tone="from-rose-600 to-pink-500" href="/kho/ton-kho?tinh_trang=het" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MiniStat label="Giá trị tồn" value={fmtShortVND(value)} note="Theo giá vốn bình quân" icon={Wallet} tone="primary" href="/kho/ton-kho" />
        <MiniStat label={`Nhập tháng ${mm}`} value={fmtShortVND(Number(mon?.in_value ?? 0))} note={`${base.filter((i) => i.qty_in > 0).length} mã có nhập`} icon={ArrowDownToLine} tone="emerald" href="/kho/phieu?loai=in" />
        <MiniStat label={`Xuất tháng ${mm}`} value={fmtShortVND(Number(mon?.out_value ?? 0))} note={`${base.filter((i) => i.qty_out > 0).length} mã có xuất`} icon={ArrowUpFromLine} tone="sky" href="/kho/phieu?loai=out" />
        <MiniStat label="Phiếu trong tháng" value={docs ?? 0} note="Nhập + xuất" icon={Files} tone="violet" href="/kho/phieu" />
        <MiniStat label="Tiền đặt hàng ước tính" value={fmtShortVND(orderCost)} note={`${low.length} mã dưới định mức`} icon={ShoppingCart} tone="amber" href="/kho/dat-hang" alert={low.length > 0} />
        <MiniStat label="Nhà cung cấp" value={suppliers.filter((s) => s.active).length} note={`${suppliers.length} đã khai báo`} icon={Truck} tone="slate" href="/kho/nha-cung-cap" />
        <MiniStat label="Kho có hàng" value={byWh.filter((w) => w.value).length} note={`/${warehouses.length} kho`} icon={Warehouse} tone="sky" href="/kho/ton-kho?xem=lo" />
        {dated.length > 0 && <MiniStat label="Lô sắp / đã hết hạn" value={expiring} note="Hết hạn hoặc còn dưới 90 ngày" icon={CalendarClock} tone="rose" href="/kho/ton-kho?xem=lo&han=sap" alert={expiring > 0} />}
      </div>
      <Card title="🏭 Kho hàng" className="mb-4">
        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          <b className="mr-1">Kho:</b>
          {[{ id: "", name: "Tất cả" }, ...warehouses].map((w) => <Link key={w.id} href={hrefWith("/kho", params, { kho: w.id || undefined })} scroll={false} className={`rounded-full px-3.5 py-1.5 text-sm font-medium border transition ${(kho ?? "") === w.id ? "bg-primary text-white border-primary" : "border-line-strong bg-surface hover:bg-soft"}`}>{w.name}</Link>)}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
          {(["het", "3", "6", "12"] as const).map((k) => <MiniStat key={k} label={hsdLabel[k]} value={hsd.filter((r) => r.b === k).length} note="lô còn tồn" icon={CalendarClock} tone={hsdTone[k]} href={`/kho/ton-kho?xem=lo&han=${k}`} alert={k === "het" && hsd.some((r) => r.b === k)} />)}
        </div>
        <ul className="space-y-1.5 text-sm">
          {hsd.map((r) => (
            <li key={r.key} className={`rounded-lg border-l-4 px-3 py-1.5 ${hsdRow[r.b]}`}><Pill className={hsdPill[r.b]}>{hsdLabel[r.b]}</Pill> <b className="font-mono">{r.it.code}</b> {r.it.name} – lô <b>{r.lot_no || "—"}</b>, HSD {dmy(r.expiry_date)}, tồn {fmtQty(r.qty)} {r.it.unit}</li>
          ))}
          {lowList.map((i) => (
            <li key={i.id} className={`rounded-lg border-l-4 px-3 py-1.5 ${i.qty <= 0 ? hsdRow.het : hsdRow["12"]}`}>⚠ <b className="font-mono">{i.code}</b> {i.name}: tồn {fmtQty(i.qty)} {i.unit} (mức tối thiểu {fmtQty(i.min_stock)})</li>
          ))}
          {!hsd.length && !lowList.length && <li className="text-emerald-700">✔ Không có cảnh báo tồn kho / hạn dùng.</li>}
        </ul>
      </Card>

      <Card title="📦 Tồn kho" className="mb-4" action={<div className="flex flex-wrap gap-2">
        <form className="flex gap-2">{kho && <input type="hidden" name="kho" value={kho} />}<input name="q" defaultValue={q ?? ""} placeholder="🔍 Tìm mã / tên…" className="input py-1.5 w-44" /></form>
        <ExportExcel fileName={`Ton-kho-${today}.xlsx`} header={tonHeader} rows={tonTable} label="Xuất Excel tồn kho" />
        <Link href="/hang-hoa" className="btn-outline">Nhập danh mục Excel</Link>
      </div>}>
        <DataTable rows={tonRows} empty={q ? "Không có mặt hàng phù hợp" : "Chưa có mặt hàng trong kho này"} tone={(i) => (i.q <= 0 && i.min_stock > 0) || i.below ? "danger" : null}
          columns={[
            { header: "Ảnh", mobile: "hide", cell: (i) => <ItemImg src={img.get(i.id)?.src} /> },
            { header: "Mã", cell: (i) => <span><span className="block font-mono font-semibold text-primary-strong">{i.code}</span><span className="lg:hidden">{i.name}</span></span> },
            { header: "Tên hàng", mobile: "hide", cell: (i) => i.name },
            { header: "Kho", label: true, cell: (i) => whName.get(i.warehouse_id ?? "") ?? warehouses[0]?.name ?? "—" },
            { header: "ĐVT", label: true, cell: (i) => i.unit },
            { header: "Hãng", label: true, cell: (i) => img.get(i.id)?.brand || "—" },
            { header: "Nhập", label: true, className: "text-right tabular-nums", cell: (i) => fmtQty(i.qty_in) },
            { header: "Xuất", label: true, className: "text-right tabular-nums", cell: (i) => fmtQty(i.qty_out) },
            { header: "Tồn", label: true, className: "text-right tabular-nums", cell: (i) => <b className={i.q <= (i.min_stock || 0) ? "text-danger" : ""}>{fmtQty(i.q)}</b> },
            { header: "Giá trị tồn", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (i) => fmtVND(Math.max(i.q, 0) * i.cost) },
            { header: "Lô / HSD / Serial", label: true, cell: (i) => <span className="text-xs leading-relaxed">{lotText(i.id).map((t) => <span key={t} className="block">{t}</span>)}</span> },
          ]} />
        <p className="text-right text-sm mt-2">Tổng giá trị tồn: <b className="tabular-nums">{fmtVND(tonRows.reduce((s, i) => s + Math.max(i.q, 0) * i.cost, 0))}</b></p>
      </Card>

      <Card title="🧾 Lịch sử nhập / xuất" className="mb-4" action={<div className="flex flex-wrap gap-2 items-center">
        <form className="flex flex-wrap gap-2 items-center">{kho && <input type="hidden" name="kho" value={kho} />}
          <label className="text-sm">Từ <input type="date" name="tu" defaultValue={tu} className="input py-1.5 w-auto inline-block" /></label>
          <label className="text-sm">Đến <input type="date" name="den" defaultValue={den} className="input py-1.5 w-auto inline-block" /></label>
          <button className="btn-outline">Lọc</button>
        </form>
        <ExportExcel fileName={`Nhap-xuat-kho-${tu}-${den}.xlsx`} header={lsHeader} rows={lsTable} label="Xuất Excel nhập-xuất" />
      </div>}>
        <DataTable rows={history} href={(l) => `/in/kho/${l.stock_docs.id}`} empty="Không có phiếu trong khoảng ngày này"
          columns={[
            { header: "Ngày", className: "whitespace-nowrap", cell: (l) => dmy(l.stock_docs.doc_date) },
            { header: "Số phiếu", cell: (l) => <span className="font-mono">{l.stock_docs.code}</span> },
            { header: "Loại", mobile: "badge", cell: (l) => <Pill className={l.stock_docs.kind === "in" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}>{l.stock_docs.kind === "in" ? "Nhập" : "Xuất"}</Pill> },
            { header: "Mã", cell: (l) => <span><span className="block font-mono">{l.product_services?.code}</span><span className="lg:hidden">{l.product_services?.name}</span></span> },
            { header: "Tên hàng", mobile: "hide", cell: (l) => l.product_services?.name },
            { header: "SL", label: true, className: "text-right tabular-nums", cell: (l) => fmtQty(l.quantity) },
            { header: "Đơn giá", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (l) => fmtVND(l.unit_price) },
            { header: "Thành tiền", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (l) => fmtVND(l.amount) },
            { header: "Lô / HSD / Serial", label: true, cell: (l) => <span className="text-xs">{[l.lot_no, l.expiry_date && dmy(l.expiry_date), l.serial].filter(Boolean).join(" · ") || "—"}</span> },
            { header: "Nhà CC / Khách", label: true, cell: (l) => l.stock_docs.suppliers?.name ?? l.stock_docs.customers?.name ?? l.stock_docs.partner_name ?? "—" },
          ]} />
      </Card>

      <div className="grid lg:grid-cols-3 gap-4 mb-4">
        <Card title="Giá trị nhập – xuất 12 tháng" icon={ChartColumn} className="lg:col-span-2"><InOutChart months={chart} /></Card>
        <Card title="Tồn kho theo nhóm hàng" icon={PieChart}><GroupDonut groups={groups} /></Card>
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <Card title="Tồn theo kho" icon={Warehouse}><GroupDonut groups={byWh} empty="Chưa có hàng trong kho" /></Card>
        <Card title="Sắp hết hàng – dự báo" icon={TriangleAlert} action={<Link href="/kho/dat-hang" className="btn-outline">Đề nghị đặt hàng<ArrowRight className="w-4 h-4" /></Link>}>
          <p className="text-xs text-muted -mt-2 mb-3">Dự kiến hết theo tốc độ xuất 90 ngày gần nhất</p>
          {!soon.length ? <Empty bare>Chưa có mặt hàng sắp hết</Empty> : (
            <ul className="space-y-3">
              {soon.map((i) => {
                const p = i.min_stock ? Math.min(100, (Math.max(i.qty, 0) / i.min_stock) * 100) : 50;
                return (
                  <li key={i.id}>
                    <div className="flex items-start justify-between gap-2 text-sm">
                      <span className="min-w-0"><b className="font-mono text-primary-strong">{i.code}</b> · {i.name}</span>
                      <Pill className={daysLeftStyle(i)}>{daysLeftLabel(i)}</Pill>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="flex-1 h-1.5 rounded-full bg-soft overflow-hidden"><span className={`block h-full rounded-full ${i.qty <= 0 || i.below ? "bg-danger" : "bg-amber-500"}`} style={{ width: `${Math.max(p, 3)}%` }} /></span>
                      <span className="text-xs text-muted tabular-nums whitespace-nowrap">{fmtQty(i.qty)}/{fmtQty(i.min_stock)} {i.unit}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card title={`Top 10 xuất nhiều nhất tháng ${mm}`} icon={TrendingUp}>
          <p className="text-xs text-muted -mt-2 mb-3">Theo giá trị xuất (giá vốn)</p>
          {!top.length ? <Empty bare>Chưa có phiếu xuất trong tháng</Empty> : (
            <ol className="space-y-2.5">
              {top.map((i, n) => (
                <li key={i.id} className="flex items-center gap-3 text-sm">
                  <span className={`w-6 h-6 shrink-0 rounded-lg flex items-center justify-center text-xs font-bold tabular-nums ${n < 3 ? "bg-primary text-white" : "bg-soft text-muted"}`}>{n + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p><b className="font-mono text-primary-strong">{i.code}</b> {i.name}</p>
                    <span className="block h-1.5 mt-1 rounded-full bg-gradient-to-r from-cyan-600 to-sky-400" style={{ width: `${Math.max((i.outValue / maxTop) * 100, 3)}%` }} />
                  </div>
                  <span className="text-right tabular-nums whitespace-nowrap"><b>{fmtShortVND(i.outValue)}</b><span className="block text-xs text-muted">{fmtQty(i.qty_out)} {i.unit}</span></span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
      <p className="text-xs text-subtle mt-4">Giá trị tồn tính theo giá nhập bình quân; mặt hàng chưa nhập lần nào dùng đơn giá danh mục. Tổng giá trị tồn: {fmtVND(value)}.</p>
    </>
  );
}
