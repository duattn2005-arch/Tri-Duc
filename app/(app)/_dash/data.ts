import { dayKey, fmtTime } from "@/lib/format";
import type { Priority, TicketStatus } from "@/lib/types";

// Dữ liệu thô từ Supabase (đã lọc theo quyền bằng RLS)
export type RawTicket = {
  id: string; code: string; title: string; status: TicketStatus; priority: Priority; technician_id: string | null;
  scheduled_start: string | null; scheduled_end: string | null; completed_at: string | null; created_at: string;
  devices: { name: string; location: string | null } | null; customers: { name: string } | null; technician: { full_name: string } | null;
};
export type RawLog = { technician_id: string; action: string; allowed: boolean; created_at: string; devices: { name: string; location: string | null; customers: { name: string } | null } | null };
export type RawTech = { id: string; full_name: string; avatar_path: string | null };

export type Stat = { n: number; delta: number | null };
export type TechState = "working" | "moving" | "offline";
export type DashData = {
  hero: { open: number; inProgress: number; overdue: number; doneMonth: number };
  perf: { month: string; maxMonth: string; rate: number; done: Stat; overdue: Stat; active: Stat; series: { m: string; n: number }[] };
  queue: { id: string; code: string; title: string; device: string; place: string; customer: string; status: TicketStatus; priority: Priority; ago: string }[];
  schedule: { day: string; today: boolean; items: { id: string; time: string; title: string; tech: string; place: string; live: boolean }[] };
  trend: Record<"7" | "30" | "90" | "365", { label: string; n: number }[]>;
  techs: { id: string; name: string; avatar: string | null; place: string; state: TechState; count: number }[] | null;
};

const rank: Record<Priority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
const ms = (v: string) => +new Date(v);
const monthStart = (m: string) => ms(`${m}-01T00:00:00+07:00`);
export const addMonth = (m: string, k: number) => {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + k, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

// Trạng thái phiếu tại thời điểm `at` (dựng lại từ created_at/completed_at; phiếu hủy không tính)
const openAt = (t: RawTicket, at: number) =>
  t.status !== "cancelled" && ms(t.created_at) < at && !(t.completed_at && ms(t.completed_at) < at) && !(t.status === "done" && !t.completed_at);
const overdueAt = (t: RawTicket, at: number) => openAt(t, at) && !!t.scheduled_end && ms(t.scheduled_end) < at;

// Tháng trước = 0 thì chênh lệch trùng chính con số -> không hiện
const diff = (n: number, prev: number) => (prev ? n - prev : null);

export const timeAgo = (v: string, now: number) => {
  const m = Math.max(0, Math.round((now - ms(v)) / 6e4));
  if (m < 1) return "Vừa xong";
  if (m < 60) return `${m} phút trước`;
  if (m < 1440) return `${Math.floor(m / 60)} giờ trước`;
  return `${Math.floor(m / 1440)} ngày trước`;
};

export function buildDashboard(
  { tickets, logs, techs }: { tickets: RawTicket[]; logs: RawLog[]; techs: RawTech[] | null },
  { month: wantMonth, day: wantDay, now = Date.now() }: { month?: string; day?: string; now?: number },
): DashData {
  const today = dayKey(new Date(now));
  const curMonth = today.slice(0, 7);
  // Chọn được mọi tháng từ 2020 tới tháng hiện tại
  const month = wantMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(wantMonth) && wantMonth >= "2020-01" && wantMonth <= curMonth ? wantMonth : curMonth;

  const open = tickets.filter((t) => t.status !== "done" && t.status !== "cancelled");
  const doneIn = (m: string) => tickets.filter((t) => t.completed_at && dayKey(t.completed_at).startsWith(m)).length;
  // Số liệu một tháng: hoàn thành trong tháng; quá hạn/đang xử lý chụp ở cuối tháng (tháng hiện tại: lúc này)
  const snap = (m: string) => {
    const at = m === curMonth ? now : monthStart(addMonth(m, 1));
    return { done: doneIn(m), overdue: tickets.filter((t) => overdueAt(t, at)).length, active: tickets.filter((t) => openAt(t, at)).length };
  };
  const cur = snap(month), prev = snap(addMonth(month, -1));
  const year = month.slice(0, 4);
  const series = Array.from({ length: +month.slice(5) }, (_, i) => ({ m: `T${i + 1}`, n: doneIn(`${year}-${String(i + 1).padStart(2, "0")}`) }));

  const queue = [...open]
    .sort((a, b) => rank[a.priority] - rank[b.priority] || (a.scheduled_end ?? "9").localeCompare(b.scheduled_end ?? "9") || b.created_at.localeCompare(a.created_at))
    .slice(0, 5)
    .map((t) => ({
      id: t.id, code: t.code, title: t.title, device: t.devices?.name ?? t.title, place: t.devices?.location ?? "—",
      customer: t.customers?.name ?? "", status: t.status, priority: t.priority, ago: timeAgo(t.created_at, now),
    }));

  const day = wantDay && /^\d{4}-\d{2}-\d{2}$/.test(wantDay) ? wantDay : today;
  const items = tickets
    .filter((t) => t.status !== "cancelled" && t.scheduled_start && dayKey(t.scheduled_start) === day)
    .sort((a, b) => a.scheduled_start!.localeCompare(b.scheduled_start!))
    .map((t) => {
      const s = ms(t.scheduled_start!), e = t.scheduled_end ? ms(t.scheduled_end) : s + 2 * 36e5;
      return {
        id: t.id, time: fmtTime(t.scheduled_start), title: t.title, tech: t.technician?.full_name ?? "Chưa phân công",
        place: [t.devices?.location, t.customers?.name].filter(Boolean).join(" · ") || "—", live: t.status !== "done" && now >= s && now < e,
      };
    });

  // Xu hướng: số phiếu tạo mới theo ngày (7/30 ngày), theo tuần (3 tháng), theo tháng (1 năm)
  const created = tickets.map((t) => dayKey(t.created_at));
  const daily = (n: number) => Array.from({ length: n }, (_, i) => {
    const d = dayKey(new Date(now - (n - 1 - i) * 864e5));
    return { label: `${d.slice(8)}/${d.slice(5, 7)}`, n: created.filter((x) => x === d).length };
  });
  const weekly = Array.from({ length: 13 }, (_, i) => {
    const from = dayKey(new Date(now - (13 - i) * 7 * 864e5 + 864e5)), to = dayKey(new Date(now - (12 - i) * 7 * 864e5));
    return { label: `${from.slice(8)}/${from.slice(5, 7)}`, n: created.filter((x) => x >= from && x <= to).length };
  });
  const monthly = Array.from({ length: 12 }, (_, i) => {
    const m = addMonth(curMonth, i - 11);
    return { label: `T${+m.slice(5)}/${m.slice(2, 4)}`, n: created.filter((x) => x.startsWith(m)).length };
  });

  let techRows: DashData["techs"] = null;
  if (techs) {
    const last = new Map<string, RawLog>();
    for (const l of logs) if (l.allowed && (!last.has(l.technician_id) || l.created_at > last.get(l.technician_id)!.created_at)) last.set(l.technician_id, l);
    const order: Record<TechState, number> = { working: 0, moving: 1, offline: 2 };
    techRows = techs.map((p) => {
      const mine = open.filter((t) => t.technician_id === p.id);
      const l = last.get(p.id);
      const state: TechState = l?.action === "check_in" ? "working" : mine.some((t) => t.scheduled_start && dayKey(t.scheduled_start) === today) ? "moving" : "offline";
      const place = state === "working"
        ? [l!.devices?.location, l!.devices?.customers?.name].filter(Boolean).join(" · ") || l!.devices?.name || "—"
        : mine[0] ? [mine[0].devices?.location, mine[0].customers?.name].filter(Boolean).join(" · ") || "—" : "Chưa có phiếu";
      return { id: p.id, name: p.full_name, avatar: p.avatar_path, place, state, count: mine.length };
    }).sort((a, b) => order[a.state] - order[b.state] || b.count - a.count).slice(0, 5);
  }

  return {
    hero: {
      open: open.length, inProgress: open.filter((t) => t.status === "in_progress").length,
      overdue: open.filter((t) => t.scheduled_end && ms(t.scheduled_end) < now).length, doneMonth: doneIn(curMonth),
    },
    perf: {
      month, maxMonth: curMonth, rate: cur.done + cur.active ? Math.round((cur.done / (cur.done + cur.active)) * 100) : 0,
      done: { n: cur.done, delta: diff(cur.done, prev.done) }, overdue: { n: cur.overdue, delta: diff(cur.overdue, prev.overdue) },
      active: { n: cur.active, delta: diff(cur.active, prev.active) }, series,
    },
    queue,
    schedule: { day, today: day === today, items },
    trend: { "7": daily(7), "30": daily(30), "90": weekly, "365": monthly },
    techs: techRows,
  };
}
