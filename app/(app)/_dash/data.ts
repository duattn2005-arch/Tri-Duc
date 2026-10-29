import { dayKey, fmtTime } from "@/lib/format";
import type { Priority, TicketStatus } from "@/lib/types";

// Dữ liệu thô từ Supabase (đã lọc theo quyền bằng RLS)
export type RawTicket = {
  id: string; code: string; title: string; status: TicketStatus; priority: Priority; technician_id: string | null;
  scheduled_start: string | null; scheduled_end: string | null; completed_at: string | null; created_at: string;
  devices: { name: string; location: string | null } | null; customers: { name: string } | null; technician: { full_name: string } | null;
};
export type RawTech = { id: string; full_name: string; avatar_path: string | null };

export type Kpi = { n: number; spark: number[]; delta: number | null };
export type QueueItem = {
  id: string; code: string; title: string; device: string; place: string; customer: string; status: TicketStatus; priority: Priority;
  ago: string; overdue: boolean; tech: string | null; techAvatar: string | null;
};
export type DashData = {
  hero: { open: Kpi; inProgress: Kpi; overdue: Kpi; done: Kpi };
  summary: { overdue: number; urgent: number; today: number };
  perf: {
    month: string; maxMonth: string; rate: number; onTime: number | null; avgHours: number | null;
    weeks: { w: string; range: string; created: number; done: number }[];
    top: { id: string; name: string; avatar: string | null; done: number }[] | null;
  };
  queue: QueueItem[];
  schedule: { day: string; today: boolean; todayKey: string; week: { d: string; n: number }[]; items: { id: string; time: string; title: string; tech: string; place: string; live: boolean; status: TicketStatus }[] };
};

const rank: Record<Priority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
const ms = (v: string) => +new Date(v);
const DAY = 864e5;
const monthStart = (m: string) => ms(`${m}-01T00:00:00+07:00`);
export const addMonth = (m: string, k: number) => {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + k, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
export const addDay = (d: string, k: number) => new Date(Date.parse(`${d}T00:00:00Z`) + k * DAY).toISOString().slice(0, 10);
const endOfDay = (d: string) => ms(`${d}T00:00:00+07:00`) + DAY;

// Trạng thái phiếu tại thời điểm `at` (dựng lại từ created_at/completed_at; phiếu hủy không tính)
const openAt = (t: RawTicket, at: number) =>
  t.status !== "cancelled" && ms(t.created_at) < at && !(t.completed_at && ms(t.completed_at) < at) && !(t.status === "done" && !t.completed_at);
const overdueAt = (t: RawTicket, at: number) => openAt(t, at) && !!t.scheduled_end && ms(t.scheduled_end) < at;
// shortcut: không lưu lịch sử đổi trạng thái nên "đang sửa" trong quá khứ = phiếu hiện đang sửa và đã mở lúc đó; cần chính xác thì thêm bảng ticket_events
const inProgressAt = (t: RawTicket, at: number) => t.status === "in_progress" && openAt(t, at);

export const timeAgo = (v: string, now: number) => {
  const m = Math.max(0, Math.round((now - ms(v)) / 6e4));
  if (m < 1) return "Vừa xong";
  if (m < 60) return `${m} phút trước`;
  if (m < 1440) return `${Math.floor(m / 60)} giờ trước`;
  return `${Math.floor(m / 1440)} ngày trước`;
};

export function buildDashboard(
  { tickets, techs }: { tickets: RawTicket[]; techs: RawTech[] | null },
  { month: wantMonth, day: wantDay, now = Date.now() }: { month?: string; day?: string; now?: number },
): DashData {
  const today = dayKey(new Date(now));
  const curMonth = today.slice(0, 7);
  // Chọn được mọi tháng từ 2020 tới tháng hiện tại
  const month = wantMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(wantMonth) && wantMonth >= "2020-01" && wantMonth <= curMonth ? wantMonth : curMonth;

  const open = tickets.filter((t) => t.status !== "done" && t.status !== "cancelled");
  const doneDay = tickets.filter((t) => t.completed_at).map((t) => ({ t, d: dayKey(t.completed_at!) }));

  // KPI: sparkline 7 ngày (chụp cuối mỗi ngày, hôm nay = lúc này) + chênh lệch so với 7 ngày trước
  const days = Array.from({ length: 7 }, (_, i) => addDay(today, i - 6));
  const at = (d: string) => (d === today ? now : endOfDay(d));
  const snapKpi = (f: (t: RawTicket, at: number) => boolean): Kpi => {
    const n = tickets.filter((t) => f(t, now)).length;
    return { n, spark: days.map((d) => tickets.filter((t) => f(t, at(d))).length), delta: n - tickets.filter((t) => f(t, now - 7 * DAY)).length };
  };
  const doneIn = (from: string, to: string) => doneDay.filter((x) => x.d >= from && x.d <= to).length;
  const thisWeek = doneIn(addDay(today, -6), today), lastWeek = doneIn(addDay(today, -13), addDay(today, -7));

  // Hiệu suất tháng: tỷ lệ hoàn thành, đúng hạn, thời gian xử lý TB, biểu đồ theo tuần, top KTV
  const doneM = doneDay.filter((x) => x.d.startsWith(month)).map((x) => x.t);
  const activeAt = month === curMonth ? now : monthStart(addMonth(month, 1));
  const active = tickets.filter((t) => openAt(t, activeAt)).length;
  const timed = doneM.filter((t) => t.scheduled_end);
  const lastDay = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
  const lastShown = month === curMonth ? +today.slice(8) : lastDay;
  const weeks = [];
  for (let s = 1, w = 1; s <= lastShown; s += 7, w++) {
    const e = Math.min(s + 6, lastDay);
    const from = `${month}-${String(s).padStart(2, "0")}`, to = `${month}-${String(e).padStart(2, "0")}`;
    weeks.push({
      w: `Tuần ${w}`, range: `${s}–${e}/${+month.slice(5)}`,
      created: tickets.filter((t) => { const d = dayKey(t.created_at); return d >= from && d <= to; }).length,
      done: doneIn(from, to),
    });
  }
  let top: DashData["perf"]["top"] = null;
  if (techs) {
    const by = new Map<string, number>();
    for (const t of doneM) if (t.technician_id) by.set(t.technician_id, (by.get(t.technician_id) ?? 0) + 1);
    top = techs.filter((p) => by.has(p.id)).map((p) => ({ id: p.id, name: p.full_name, avatar: p.avatar_path, done: by.get(p.id)! }))
      .sort((a, b) => b.done - a.done).slice(0, 5);
  }

  const avatars = new Map((techs ?? []).map((p) => [p.id, p.avatar_path]));
  const queue = [...open]
    .sort((a, b) => rank[a.priority] - rank[b.priority] || (a.scheduled_end ?? "9").localeCompare(b.scheduled_end ?? "9") || b.created_at.localeCompare(a.created_at))
    .slice(0, 30)
    .map((t) => ({
      id: t.id, code: t.code, title: t.title, device: t.devices?.name ?? t.title, place: t.devices?.location ?? "",
      customer: t.customers?.name ?? "", status: t.status, priority: t.priority, ago: timeAgo(t.created_at, now),
      overdue: !!t.scheduled_end && ms(t.scheduled_end) < now, tech: t.technician?.full_name ?? null, techAvatar: t.technician_id ? avatars.get(t.technician_id) ?? null : null,
    }));

  const day = wantDay && /^\d{4}-\d{2}-\d{2}$/.test(wantDay) ? wantDay : today;
  const scheduled = tickets.filter((t) => t.status !== "cancelled" && t.scheduled_start);
  const startKeys = scheduled.map((t) => dayKey(t.scheduled_start!));
  // Dải 7 ngày: tuần (thứ Hai → Chủ nhật) chứa ngày đang xem
  const monday = addDay(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => { const d = addDay(monday, i); return { d, n: startKeys.filter((x) => x === d).length }; });
  const items = scheduled
    .filter((_, i) => startKeys[i] === day)
    .sort((a, b) => a.scheduled_start!.localeCompare(b.scheduled_start!))
    .map((t) => {
      const s = ms(t.scheduled_start!), e = t.scheduled_end ? ms(t.scheduled_end) : s + 2 * 36e5;
      return {
        id: t.id, time: fmtTime(t.scheduled_start), title: t.title, tech: t.technician?.full_name ?? "Chưa phân công", status: t.status,
        place: [t.devices?.location, t.customers?.name].filter(Boolean).join(" · "), live: t.status !== "done" && now >= s && now < e,
      };
    });

  const overdue = snapKpi(overdueAt);
  return {
    hero: {
      open: snapKpi(openAt), inProgress: snapKpi(inProgressAt), overdue,
      done: { n: doneDay.filter((x) => x.d.startsWith(curMonth)).length, spark: days.map((d) => doneIn(d, d)), delta: thisWeek - lastWeek },
    },
    summary: { overdue: overdue.n, urgent: open.filter((t) => t.priority === "urgent").length, today: startKeys.filter((x, i) => x === today && scheduled[i].status !== "done").length },
    perf: {
      month, maxMonth: curMonth, rate: doneM.length + active ? Math.round((doneM.length / (doneM.length + active)) * 100) : 0,
      onTime: timed.length ? Math.round((timed.filter((t) => ms(t.completed_at!) <= ms(t.scheduled_end!)).length / timed.length) * 100) : null,
      avgHours: doneM.length ? doneM.reduce((s, t) => s + (ms(t.completed_at!) - ms(t.created_at)), 0) / doneM.length / 36e5 : null,
      weeks, top,
    },
    queue,
    schedule: { day, today: day === today, todayKey: today, week, items },
  };
}
