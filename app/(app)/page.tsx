import Link from "next/link";
import { AlertTriangle, CheckCircle2, ClipboardList, Clock, ScanLine, ShieldX, Timer, Wrench } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Kpi, PriorityBadge, StatusBadge } from "@/components/ui";
import { getProfile, isStaff } from "@/lib/auth";
import { dayKey, fmtDateTime, fmtTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { statusLabel, statusStyle, ticketSelect, type Ticket, type TicketStatus } from "@/lib/types";

type Log = { id: string; action: string; allowed: boolean; reason: string | null; created_at: string; technician_id: string; technician: { full_name: string } | null; devices: { name: string } | null };
const priorityRank = { urgent: 0, high: 1, normal: 2, low: 3 };

export default async function DashboardPage() {
  const profile = await getProfile();
  const staff = isStaff(profile.role);
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  // shortcut: tính KPI trong bộ nhớ, đủ cho vài nghìn phiếu; nhiều hơn thì chuyển sang view SQL
  const [{ data: t }, { data: l }] = await Promise.all([
    supabase.from("tickets").select(ticketSelect).order("created_at", { ascending: false }).limit(2000),
    supabase.from("scan_logs").select("id, action, allowed, reason, created_at, technician_id, technician:profiles!technician_id(full_name), devices(name)").gte("created_at", since).order("created_at", { ascending: false }),
  ]);
  const tickets = (t ?? []) as Ticket[];
  const logs = (l ?? []) as unknown as Log[];

  const now = Date.now();
  const today = dayKey(new Date());
  const month = today.slice(0, 7);
  const open = tickets.filter((x) => x.status !== "done" && x.status !== "cancelled");
  const overdue = open.filter((x) => x.scheduled_end && +new Date(x.scheduled_end) < now);
  const doneMonth = tickets.filter((x) => x.completed_at && dayKey(x.completed_at).startsWith(month));
  const durations = doneMonth.map((x) => +new Date(x.completed_at!) - +new Date(x.scheduled_start ?? x.created_at)).filter((d) => d > 0);
  const avgHours = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length / 36e5 : null;
  const todayLogs = logs.filter((x) => dayKey(x.created_at) === today);
  const todayTickets = tickets.filter((x) => x.scheduled_start && dayKey(x.scheduled_start) === today).sort((a, b) => a.scheduled_start!.localeCompare(b.scheduled_start!));
  const priorityList = [...open].sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]).slice(0, 6);

  // KTV đang ở hiện trường: lượt quét hợp lệ gần nhất là check-in
  const lastAllowed = new Map<string, Log>();
  for (const x of logs) if (x.allowed && !lastAllowed.has(x.technician_id)) lastAllowed.set(x.technician_id, x);
  const onSite = [...lastAllowed.values()].filter((x) => x.action === "check_in");

  const byStatus = (Object.keys(statusLabel) as TicketStatus[]).map((s) => ({ s, n: tickets.filter((x) => x.status === s).length }));
  const maxStatus = Math.max(1, ...byStatus.map((x) => x.n));

  return (
    <>
      <PageHeader title={`Xin chào, ${profile.full_name}`} subtitle={staff ? "Tình hình vận hành đội kỹ thuật" : "Công việc của bạn"} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 mb-3 sm:mb-4 stagger">
        <Kpi label="Đang mở" value={open.length} icon={ClipboardList} hint={`${open.filter((x) => x.status === "in_progress").length} đang sửa`} />
        <Kpi label="Quá hạn" value={overdue.length} icon={AlertTriangle} tone={overdue.length ? "rose" : "emerald"} hint="Quá giờ hẹn hoàn thành" />
        <Kpi label="Xong tháng này" value={doneMonth.length} icon={CheckCircle2} tone="emerald" hint={avgHours != null ? `TB ${avgHours.toFixed(1)} giờ/phiếu` : "Chưa có phiếu xong"} />
        <Kpi label="Quét hôm nay" value={todayLogs.filter((x) => x.allowed).length} icon={ScanLine} tone="sky" hint={<span className={todayLogs.some((x) => !x.allowed) ? "text-rose-700" : ""}>{todayLogs.filter((x) => !x.allowed).length} bị từ chối</span>} />
      </div>

      <div className="grid lg:grid-cols-3 gap-3 sm:gap-4 stagger">
        <section className="card p-4 sm:p-5 lg:col-span-2 order-2 lg:order-none">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold flex items-center gap-2"><Wrench className="w-4 h-4 text-[#0e7c86]" />Phiếu cần ưu tiên</h2>
            <Link href="/phieu" className="text-xs text-[#0e7c86] hover:underline">Xem tất cả</Link>
          </div>
          {priorityList.length ? (
            <ul className="divide-y divide-[#f1f5f9]">
              {priorityList.map((x) => (
                <li key={x.id}>
                  <Link href={`/phieu/${x.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:text-[#0e7c86]">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{x.title}</p>
                      <p className="text-xs text-[#64748b]"><span className="font-mono">{x.code}</span> · {x.technician?.full_name ?? "Chưa phân công"} · {x.customers?.name ?? "—"}</p>
                    </div>
                    <div className="flex gap-1.5"><PriorityBadge p={x.priority} /><StatusBadge s={x.status} /></div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-[#64748b]">Không có phiếu đang mở.</p>}
        </section>

        <section className="card p-4 sm:p-5 order-1 lg:order-none">
          <h2 className="font-semibold flex items-center gap-2 mb-3"><Clock className="w-4 h-4 text-[#0e7c86]" />Lịch hôm nay</h2>
          {todayTickets.length ? (
            <ul className="space-y-2.5">
              {todayTickets.map((x) => (
                <li key={x.id}>
                  <Link href={`/phieu/${x.id}`} className="flex gap-3 hover:text-[#0e7c86]">
                    <span className="font-mono text-xs text-[#0e7c86] pt-0.5 w-11 shrink-0">{fmtTime(x.scheduled_start)}</span>
                    <div className="min-w-0"><p className="text-sm font-medium truncate">{x.title}</p><p className="text-xs text-[#64748b]">{x.technician?.full_name ?? "Chưa phân công"}</p></div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-[#64748b]">Không có lịch hôm nay.</p>}
        </section>

        <section className="card p-4 sm:p-5 order-3 lg:order-none">
          <h2 className="font-semibold mb-3">Phân bố trạng thái phiếu</h2>
          <ul className="space-y-2">
            {byStatus.map(({ s, n }) => (
              <li key={s} className="text-sm">
                <div className="flex justify-between mb-0.5"><span>{statusLabel[s]}</span><span className="font-mono">{n}</span></div>
                <div className="h-2 rounded-full bg-[#f1f5f9]"><div className={`h-2 rounded-full border ${statusStyle[s]}`} style={{ width: `${(n / maxStatus) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-4 sm:p-5 order-3 lg:order-none">
          <h2 className="font-semibold flex items-center gap-2 mb-3"><Timer className="w-4 h-4 text-[#0e7c86]" />{staff ? "KTV đang tại hiện trường" : "Trạng thái của bạn"}</h2>
          {onSite.length ? (
            <ul className="space-y-2.5">
              {onSite.map((x) => (
                <li key={x.id} className="text-sm">
                  <p className="font-medium">{x.technician?.full_name}</p>
                  <p className="text-xs text-[#64748b]">{x.devices?.name} · từ {fmtDateTime(x.created_at)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-[#64748b]">Không có ai đang check-in.</p>}
        </section>

        <section className="card p-4 sm:p-5 order-3 lg:order-none">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Lượt quét gần đây</h2>
            <Link href="/lich-su-quet" className="text-xs text-[#0e7c86] hover:underline">Xem tất cả</Link>
          </div>
          {logs.length ? (
            <ul className="space-y-2.5">
              {logs.slice(0, 6).map((x) => (
                <li key={x.id} className="flex items-start gap-2 text-sm">
                  {x.allowed ? <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> : <ShieldX className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />}
                  <div className="min-w-0">
                    <p className="font-medium truncate">{x.technician?.full_name} · {x.action === "check_in" ? "Check-in" : "Check-out"}</p>
                    <p className="text-xs text-[#64748b] truncate">{x.devices?.name ?? "Mã không hợp lệ"} · {fmtDateTime(x.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-[#64748b]">Chưa có lượt quét trong 30 ngày.</p>}
        </section>
      </div>
    </>
  );
}
