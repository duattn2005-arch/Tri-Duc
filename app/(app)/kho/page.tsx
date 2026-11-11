import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Boxes, ChartColumn, Coins, FilePlus2, Files, PieChart, TrendingUp, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, Empty, Pill, StatCard } from "@/components/ui";
import { canStock, getProfile } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { fmtShortVND, fmtVND, productKindLabel } from "@/lib/sales";
import { daysLeftLabel, daysLeftStyle, fmtQty, loadStock, monthStart } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import { GroupDonut, InOutChart } from "./Charts";

// Bảng điều khiển kho: chỉ số, nhập-xuất 12 tháng, tồn theo nhóm, sắp hết hàng, top xuất trong tháng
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
  const [stock, { data: monthly }, { count: docs }] = await Promise.all([
    loadStock(monthStart(ym), today),
    supabase.rpc("stock_monthly", { p_from: `${months[0].key}-01` }),
    supabase.from("stock_docs").select("id", { count: "exact", head: true }).gte("doc_date", monthStart(ym)),
  ]);
  const mv = new Map(((monthly ?? []) as { month: string; in_value: number; out_value: number }[]).map((r) => [r.month, r]));
  const chart = months.map((x) => ({ label: x.label, in: Number(mv.get(x.key)?.in_value ?? 0), out: Number(mv.get(x.key)?.out_value ?? 0) }));
  const value = stock.reduce((s, i) => s + i.value, 0);
  const low = stock.filter((i) => i.below);
  const groups = ["thiet_bi", "linh_kien", "vat_tu"].map((k) => ({ label: productKindLabel[k], value: stock.filter((i) => i.kind === k).reduce((s, i) => s + i.value, 0) }));
  // Sắp hết: dưới định mức hoặc dự kiến hết trong 30 ngày, gần hết nhất lên đầu
  const soon = stock.filter((i) => i.below || (i.daysLeft != null && i.daysLeft < 30)).sort((a, b) => (a.qty <= 0 ? -1 : 0) - (b.qty <= 0 ? -1 : 0) || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9)).slice(0, 8);
  const top = stock.filter((i) => i.qty_out > 0).map((i) => ({ ...i, outValue: i.qty_out * i.cost })).sort((a, b) => b.outValue - a.outValue).slice(0, 10);
  const maxTop = top[0]?.outValue || 1;

  return (
    <>
      <PageHeader title="Bảng điều khiển kho" subtitle="Toàn cảnh kho hàng: giá trị tồn, nhập-xuất, cảnh báo sắp hết" actions={<Link href="/kho/lap-phieu" className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập phiếu</Link>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard label="Mã hàng trong kho" value={stock.length} icon={Boxes} href="/kho/ton-kho" />
        <Link href="/kho/ton-kho" className="card card-hover p-3.5 flex items-center gap-3">
          <span className="icon-tile w-10 h-10 text-emerald-600"><Coins className="w-5 h-5" /></span>
          <div className="min-w-0"><p className="text-2xl font-bold leading-none tabular-nums">{fmtShortVND(value)}</p><p className="text-[13px] text-muted mt-1">Giá trị tồn (giá vốn)</p></div>
        </Link>
        <StatCard label="Mã dưới định mức" value={low.length} icon={TriangleAlert} tone={low.length ? "text-danger" : "text-emerald-600"} hint={`${stock.filter((i) => i.qty <= 0 && i.min_stock > 0).length} mã đã hết`} href="/kho/dat-hang" />
        <StatCard label={`Phiếu tháng ${m}/${y}`} value={docs ?? 0} icon={Files} href="/kho/phieu" />
      </div>
      <div className="grid lg:grid-cols-3 gap-4 mb-4">
        <Card title="Giá trị nhập – xuất theo tháng" icon={ChartColumn} className="lg:col-span-2"><InOutChart months={chart} /></Card>
        <Card title="Tồn kho theo nhóm hàng" icon={PieChart}><GroupDonut groups={groups} /></Card>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Sắp hết hàng – dự báo" icon={TriangleAlert} action={<Link href="/kho/dat-hang" className="btn-outline">Đề nghị đặt hàng<ArrowRight className="w-4 h-4" /></Link>}>
          <p className="text-xs text-muted -mt-2 mb-3">Dự kiến hết theo tốc độ xuất 90 ngày gần nhất</p>
          {!soon.length ? <Empty bare>Chưa có mặt hàng sắp hết</Empty> : (
            <ul className="space-y-3">
              {soon.map((i) => {
                const pct = i.min_stock ? Math.min(100, (Math.max(i.qty, 0) / i.min_stock) * 100) : 50;
                return (
                  <li key={i.id}>
                    <div className="flex items-start justify-between gap-2 text-sm">
                      <span className="min-w-0"><b className="font-mono text-primary-strong">{i.code}</b> · {i.name}</span>
                      <Pill className={daysLeftStyle(i)}>{daysLeftLabel(i)}</Pill>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="flex-1 h-1.5 rounded-full bg-soft overflow-hidden"><span className={`block h-full rounded-full ${i.qty <= 0 || i.below ? "bg-danger" : "bg-amber-500"}`} style={{ width: `${Math.max(pct, 3)}%` }} /></span>
                      <span className="text-xs text-muted tabular-nums whitespace-nowrap">{fmtQty(i.qty)}/{fmtQty(i.min_stock)} {i.unit}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card title={`Top 10 xuất nhiều nhất tháng ${m}/${y}`} icon={TrendingUp}>
          <p className="text-xs text-muted -mt-2 mb-3">Theo giá trị xuất (giá vốn)</p>
          {!top.length ? <Empty bare>Chưa có phiếu xuất trong tháng</Empty> : (
            <ol className="space-y-2.5">
              {top.map((i, n) => (
                <li key={i.id} className="flex items-center gap-3 text-sm">
                  <span className="w-5 text-right text-muted tabular-nums">{n + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p><b className="font-mono text-primary-strong">{i.code}</b> {i.name}</p>
                    <span className="block h-1.5 mt-1 rounded-full bg-primary/80" style={{ width: `${Math.max((i.outValue / maxTop) * 100, 3)}%` }} />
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
