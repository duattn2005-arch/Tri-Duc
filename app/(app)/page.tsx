import Link from "next/link";
import { AlertTriangle, CheckCircle2, ClipboardList, Clock, ScanLine, ShieldX, Timer, Wrench } from "lucide-react";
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
      {/* chữ trắng trên teal #0E7C86 ≈ 4,9:1, đạt WCAG AA */}
      <header className="hero-teal text-white rounded-2xl px-4 py-5 lg:px-6 lg:py-6 mb-4">
        <h1 className="text-2xl lg:text-3xl font-bold tracking-tight break-words">Xin chào, {profile.full_name?.trim().split(" ").pop() || "bạn"}</h1>
        <p className="text-[15px] mt-1 break-words">{staff ? "Tình hình vận hành đội kỹ thuật" : "Công việc của bạn"}</p>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3 stagger">
        <Kpi label="Phiếu đang mở" value={open.length} icon={ClipboardList} href="/phieu?trang_thai=mo" hint={`${open.filter((x) => x.status === "in_progress").length} đang sửa`} />
        <Kpi label="Quá hạn" value={overdue.length} icon={AlertTriangle} tone={overdue.length ? "red" : "emerald"} href="/phieu?trang_thai=qua_han" hint="Quá giờ hẹn hoàn thành" />
        <Kpi label="Xong tháng này" value={doneMonth.length} icon={CheckCircle2} tone="emerald" href="/phieu?trang_thai=done" hint={avgHours != null ? `Trung bình ${avgHours.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giờ/phiếu` : "Chưa có phiếu hoàn thành"} />
        <Kpi label="Quét hôm nay" value={todayLogs.filter((x) => x.allowed).length} icon={ScanLine} tone="sky" href={`/lich-su-quet?tu=${today}&den=${today}`} hint={<span className={todayLogs.some((x) => !x.allowed) ? "text-danger" : ""}>{todayLogs.filter((x) => !x.allowed).length} bị từ chối</span>} />
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3 stagger">
        <section className="card p-3 md:p-4 lg:col-span-2 order-2 lg:order-none">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-semibold flex items-center gap-2"><Wrench className="w-4 h-4 text-primary" />Phiếu cần ưu tiên</h2>
            <Link href="/phieu" className="text-[13px] text-primary hover:underline shrink-0">Xem tất cả</Link>
          </div>
          {priorityList.length ? (
            <ul className="divide-y divide-line">
              {priorityList.map((x) => (
                <li key={x.id}>
                  <Link href={`/phieu/${x.id}`} className="grid gap-2 py-2.5 sm:grid-cols-[1fr_auto] sm:items-center hover:text-primary">
                    <div className="min-w-0">
                      <p className="text-[15px] lg:text-sm font-medium break-words">{x.title}</p>
                      <p className="text-[13px] text-muted break-words"><span className="font-mono">{x.code}</span> · {x.technician?.full_name ?? "Chưa phân công"} · {x.customers?.name ?? "—"}</p>
                    </div>
                    {/* 2 cột cố định để badge thẳng hàng giữa các dòng; thứ tự Trạng thái | Ưu tiên như danh sách phiếu */}
                    <div className="grid grid-cols-[9.5rem_8.5rem] gap-1.5 justify-items-start"><StatusBadge s={x.status} /><PriorityBadge p={x.priority} /></div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-[15px] lg:text-sm text-muted">Không có phiếu đang mở. Phiếu mới tạo sẽ hiện ở đây.</p>}
        </section>

        <section className="card p-3 md:p-4 order-1 lg:order-none">
          <h2 className="font-semibold flex items-center gap-2 mb-3"><Clock className="w-4 h-4 text-primary" />Lịch hôm nay</h2>
          {todayTickets.length ? (
            <ul className="space-y-2.5">
              {todayTickets.map((x) => (
                <li key={x.id}>
                  <Link href={`/phieu/${x.id}`} className="flex gap-3 hover:text-primary">
                    <span className="font-mono text-[13px] text-primary pt-0.5 w-12 shrink-0">{fmtTime(x.scheduled_start)}</span>
                    <div className="min-w-0"><p className="text-[15px] lg:text-sm font-medium break-words">{x.title}</p><p className="text-[13px] text-muted break-words">{x.technician?.full_name ?? "Chưa phân công"}</p></div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-[15px] lg:text-sm text-muted">Hôm nay chưa có lịch hẹn. Xem thêm ở trang Lịch làm việc.</p>}
        </section>

        <section className="card p-3 md:p-4 order-3 lg:order-none">
          <h2 className="font-semibold mb-3">Phân bố trạng thái phiếu</h2>
          <ul className="space-y-2">
            {byStatus.map(({ s, n }) => (
              <li key={s} className="text-[15px] lg:text-sm">
                <div className="flex justify-between gap-2 mb-0.5"><span>{statusLabel[s]}</span><span className="font-mono">{n}</span></div>
                <div className="h-2 rounded-full bg-soft"><div className={`h-2 rounded-full border ${statusStyle[s]}`} style={{ width: `${(n / maxStatus) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-3 md:p-4 order-3 lg:order-none">
          <h2 className="font-semibold flex items-center gap-2 mb-3"><Timer className="w-4 h-4 text-primary" />{staff ? "Kỹ thuật viên đang ở hiện trường" : "Trạng thái của bạn"}</h2>
          {onSite.length ? (
            <ul className="space-y-2.5">
              {onSite.map((x) => (
                <li key={x.id} className="text-[15px] lg:text-sm">
                  <p className="font-medium break-words">{x.technician?.full_name ?? "—"}</p>
                  <p className="text-[13px] text-muted break-words">{x.devices?.name ?? "—"} · từ {fmtDateTime(x.created_at)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-[15px] lg:text-sm text-muted">{staff ? "Không có kỹ thuật viên nào đang check-in." : "Bạn chưa check-in thiết bị nào."}</p>}
        </section>

        <section className="card p-3 md:p-4 order-3 lg:order-none">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-semibold">Lượt quét gần đây</h2>
            <Link href="/lich-su-quet" className="text-[13px] text-primary hover:underline shrink-0">Xem tất cả</Link>
          </div>
          {logs.length ? (
            <ul className="space-y-2.5">
              {logs.slice(0, 6).map((x) => (
                <li key={x.id} className="flex items-start gap-2 text-[15px] lg:text-sm">
                  {x.allowed ? <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> : <ShieldX className="w-4 h-4 text-danger mt-0.5 shrink-0" />}
                  <div className="min-w-0">
                    <p className="font-medium break-words">{x.technician?.full_name ?? "—"} · {x.action === "check_in" ? "Check-in" : "Check-out"}</p>
                    <p className="text-[13px] text-muted break-words">{x.devices?.name ?? "Mã QR không hợp lệ"} · {fmtDateTime(x.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-[15px] lg:text-sm text-muted">Chưa có lượt quét nào trong 30 ngày qua.</p>}
        </section>
      </div>
    </>
  );
}
