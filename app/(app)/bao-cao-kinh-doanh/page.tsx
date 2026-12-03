import { redirect } from "next/navigation";
import { BadgeCheck, Banknote, FileText, TrendingUp } from "lucide-react";
import { FilterSheet } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { Card, Empty } from "@/components/ui";
import { canSell, getProfile, isSalesLead } from "@/lib/auth";
import { dayKey, fmtDate } from "@/lib/format";
import { fmtVND, quoteStatusLabel, type QuoteStatus } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { addMonth } from "../_dash/data";
import { QuoteChart } from "../kinh-doanh/Chart";
import { ListExport } from "@/components/ListExport";

type Q = { id: string; code: string; subject: string; status: QuoteStatus; total: number; issue_date: string; created_by: string | null; customer_id: string; customers: { name: string } | null; creator: { full_name: string } | null };
type Agg = { name: string; count: number; value: number; accepted: number; acceptedValue: number; reached: number };

const isDay = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");

// Gom theo khóa: số báo giá, giá trị, đã chấp nhận, số đã tới tay khách (để tính tỷ lệ chuyển đổi)
function group(list: Q[], key: (q: Q) => [string, string]) {
  const m = new Map<string, Agg>();
  for (const q of list) {
    const [k, name] = key(q);
    const a = m.get(k) ?? { name, count: 0, value: 0, accepted: 0, acceptedValue: 0, reached: 0 };
    a.count++; a.value += Number(q.total);
    if (q.status === "accepted") { a.accepted++; a.acceptedValue += Number(q.total); }
    if (["sent", "accepted", "declined"].includes(q.status)) a.reached++;
    m.set(k, a);
  }
  return [...m.values()].sort((x, y) => y.value - x.value);
}

function AggTable({ rows, first }: { rows: Agg[]; first: string }) {
  if (!rows.length) return <Empty bare>Không có dữ liệu trong khoảng thời gian này</Empty>;
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-sm min-w-[560px]">
        <thead><tr className="text-left text-xs text-muted bg-soft/70">
          <th className="px-2 py-2">{first}</th><th className="px-2 py-2 text-right">Số báo giá</th><th className="px-2 py-2 text-right">Giá trị</th>
          <th className="px-2 py-2 text-right">Giá trị khách chấp nhận</th><th className="px-2 py-2 text-right">Tỷ lệ chuyển đổi</th>
        </tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line last:border-0">
              <td className="px-2 py-2.5 font-medium">{r.name}</td>
              <td className="px-2 py-2.5 text-right tabular-nums">{r.count}</td>
              <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtVND(r.value)}</td>
              <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtVND(r.acceptedValue)}</td>
              <td className="px-2 py-2.5 text-right tabular-nums">{pct(r.accepted, r.reached)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function SalesReportPage({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string }> }) {
  const sp = await searchParams;
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const lead = isSalesLead(profile.role);
  const today = dayKey(new Date());
  const from = isDay(sp.tu) ? sp.tu! : `${today.slice(0, 4)}-01-01`;
  const to = isDay(sp.den) ? sp.den! : today;
  const supabase = await createClient();
  // RLS: nhân viên KD chỉ thấy báo giá của mình; trưởng bộ phận + admin thấy toàn bộ. Không tính báo giá đã hủy.
  // shortcut: tổng hợp trong bộ nhớ, đủ cho vài nghìn báo giá; nhiều hơn thì chuyển sang view SQL
  const { data } = await supabase.from("quotations")
    .select("id, code, subject, status, total, issue_date, created_by, customer_id, customers(name), creator:profiles!created_by(full_name)")
    .gte("issue_date", from).lte("issue_date", to).neq("status", "cancelled")
    .order("issue_date", { ascending: false }).limit(5000);
  const list = (data ?? []) as unknown as Q[];
  const all = group(list, () => ["all", ""])[0] ?? { count: 0, value: 0, accepted: 0, acceptedValue: 0, reached: 0 };

  // Biểu đồ theo tháng trong khoảng lọc (tối đa 24 tháng gần nhất của khoảng)
  const months: { label: string; count: number; value: number; accepted: number }[] = [];
  for (let m = to.slice(0, 7); m >= from.slice(0, 7) && months.length < 24; m = addMonth(m, -1)) {
    const inM = list.filter((q) => q.issue_date.startsWith(m));
    months.unshift({ label: `T${+m.slice(5)}/${m.slice(2, 4)}`, count: inM.length, value: inM.reduce((s, q) => s + Number(q.total), 0), accepted: inM.filter((q) => q.status === "accepted").length });
  }
  const byStaff = lead ? group(list, (q) => [q.created_by ?? "-", q.creator?.full_name ?? "Không rõ"]) : [];
  const byCustomer = group(list, (q) => [q.customer_id, q.customers?.name ?? "Không rõ"]).slice(0, 20);
  const active = +isDay(sp.tu) + +isDay(sp.den);

  return (
    <>
      <PageHeader
        title="Báo cáo kinh doanh"
        subtitle={`${fmtDate(from)} – ${fmtDate(to)}${lead ? "" : " · báo giá do bạn lập hoặc phụ trách"}`}
        actions={<>
          <FilterSheet active={active}>
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="label">Từ ngày</span><input type="date" name="tu" defaultValue={from} className="input" /></label>
              <label className="block"><span className="label">Đến ngày</span><input type="date" name="den" defaultValue={to} className="input" /></label>
            </div>
          </FilterSheet>
          <ListExport
            title="Báo cáo kinh doanh"
            subtitle={`${fmtDate(from)} – ${fmtDate(to)}`}
            fileName={`bao-cao-kinh-doanh-${from}-${to}.xlsx`}
            header={["Mã báo giá", "Ngày lập", "Khách hàng", "Nội dung", "Người lập", "Trạng thái", "Tổng tiền (VNĐ)"]}
            rows={list.map((q) => [q.code, fmtDate(q.issue_date), q.customers?.name ?? "", q.subject, q.creator?.full_name ?? "", quoteStatusLabel[q.status], Math.round(Number(q.total))])}
          />
        </>}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4">
        {[
          { icon: FileText, label: "Số báo giá", v: String(all.count), tone: "text-primary" },
          { icon: Banknote, label: "Tổng giá trị", v: fmtVND(all.value), tone: "text-primary" },
          { icon: BadgeCheck, label: "Giá trị khách chấp nhận", v: fmtVND(all.acceptedValue), tone: "text-emerald-600" },
          { icon: TrendingUp, label: "Tỷ lệ chuyển đổi", v: pct(all.accepted, all.reached), tone: "text-violet-600" },
        ].map(({ icon: Icon, label, v, tone }) => (
          <div key={label} className="card p-4 min-w-0">
            <p className="text-[13px] text-muted flex items-center gap-1.5"><Icon className={`w-4 h-4 ${tone}`} />{label}</p>
            <p className="text-lg sm:text-xl font-bold tabular-nums mt-1.5 break-words">{v}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-subtle -mt-2 mb-4">Không tính báo giá đã hủy. Tỷ lệ chuyển đổi = khách chấp nhận / báo giá đã gửi khách. Chưa có dữ liệu hóa đơn nên báo cáo không hiển thị doanh thu.</p>
      <div className="flex flex-col gap-4">
        <Card title="Báo giá theo tháng"><QuoteChart months={months} /></Card>
        {lead && <Card title="Theo nhân viên lập"><AggTable rows={byStaff} first="Nhân viên" /></Card>}
        <Card title="Theo khách hàng (20 khách hàng giá trị cao nhất)"><AggTable rows={byCustomer} first="Khách hàng" /></Card>
      </div>
    </>
  );
}
