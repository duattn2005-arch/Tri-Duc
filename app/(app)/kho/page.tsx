import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, Boxes, CalendarClock, ChartColumn, FilePlus2, Files, PackageCheck, PackageX, PieChart, ShoppingCart, TrendingUp, Truck, TriangleAlert, Wallet, Warehouse } from "lucide-react";
import { brand } from "@/config/brand";
import { PageHeader } from "@/components/PageHeader";
import { PrintPreview } from "@/components/PrintPreview";
import { HeroBanner, MiniStat, StatTile } from "@/components/StatTiles";
import { Card, Empty, Pill } from "@/components/ui";
import { canStock, getProfile } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { fmtShortVND, fmtVND, productKindLabel } from "@/lib/sales";
import { daysLeftLabel, daysLeftStyle, fmtQty, loadLots, loadStock, loadSuppliers, loadWarehouses, monthStart } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "../bao-cao-kinh-doanh/ExportExcel";
import { GroupDonut, InOutChart } from "./Charts";

// Bảng điều khiển kho: băng chào, chỉ số, nhập-xuất 12 tháng, tồn theo nhóm / kho, sắp hết hàng, top xuất trong tháng
export default async function StockDashboard() {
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
        subtitle="Số liệu kho trên một màn hình: giá trị tồn, nhập – xuất, cảnh báo sắp hết"
        actions={<>
          <PrintPreview title="Báo cáo tổng hợp kho" subtitle={`Tháng ${mm}`} header={header} rows={summary} fileName={`Tong-hop-kho-${ym}`} landscape={false} />
          <ExportExcel fileName={`Tong-hop-kho-${ym}.xlsx`} header={header} rows={summary} />
          <Link href="/kho/lap-phieu" className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập phiếu</Link>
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
