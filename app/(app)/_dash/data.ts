import { dayKey, fmtTime } from "@/lib/format";
import type { Priority, TicketStatus } from "@/lib/types";

// Dữ liệu thô từ Supabase (đã lọc theo quyền bằng RLS)
export type RawTicket = {
  id: string; code: string; title: string; status: TicketStatus; priority: Priority; technician_id: string | null; device_id: string | null;
  scheduled_start: string | null; scheduled_end: string | null; completed_at: string | null; created_at: string;
  devices: { name: string; location: string | null; catalog_id: string | null; model: string | null } | null; customers: { name: string } | null; technician: { full_name: string } | null;
};
export type RawTech = { id: string; full_name: string; avatar_path: string | null };
export type RawDevice = { id: string; code: string; name: string; model: string | null; location: string | null; catalog_id: string | null; customers: { name: string } | null };
export type RawPlan = { id: string; title: string; next_due: string; technician_id: string | null; customers: { name: string } | null; devices: { name: string } | null };

export type Kpi = { n: number; delta: number | null; sub: string };
export type DeviceState = "ok" | "pending" | "repair" | "parts";
export const deviceStateLabel: Record<DeviceState, string> = { ok: "Hoạt động tốt", pending: "Chờ xử lý", repair: "Đang sửa", parts: "Chờ linh kiện" };
export type Row = {
  id: string; code: string; title: string; device: string; catalogId: string | null; model: string | null; place: string; customer: string;
  status: TicketStatus; priority: Priority; created: string; overdue: boolean; tech: string | null; techAvatar: string | null;
};
export type DashData = {
  kpi: { open: Kpi; overdue: Kpi; done: Kpi; devicesOk: Kpi; month: number };
  summary: { overdue: number; urgent: number; today: number };
  months: { m: string; label: string; created: number; done: number }[];
  devices: { total: number; by: { k: DeviceState; n: number }[] };
  plans: { id: string; title: string; place: string; due: string; days: number }[];
  attention: { id: string; name: string; place: string; reason: string; tone: "danger" | "warning" | "info" }[];
  techs: { id: string; name: string; avatar: string | null; state: "repair" | "busy" | "free"; open: number; done: number }[] | null;
  rows: Row[];
  today: { id: string; time: string; title: string; tech: string; place: string; live: boolean; status: TicketStatus }[];
  // Biểu đồ (trang Tổng quan dạng toàn biểu đồ)
  daily: { d: string; label: string; created: number; done: number }[]; // 60 ngày gần nhất
  byStatus: { k: TicketStatus; n: number }[]; // phiếu tạo trong 90 ngày, theo trạng thái hiện tại (trừ hủy)
  byPriority: { k: Priority; n: number }[]; // phiếu đang mở theo mức độ
  byCustomer: { name: string; n: number }[]; // 90 ngày, 8 khách nhiều nhất + "Khác"
  topDevices: { name: string; n: number }[]; // thiết bị sửa nhiều nhất 90 ngày
};

const rank: Record<Priority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
const ms = (v: string) => +new Date(v);
const DAY = 864e5;
const isOpen = (t: RawTicket) => t.status !== "done" && t.status !== "cancelled";
export const addMonth = (m: string, k: number) => {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + k, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
export const addDay = (d: string, k: number) => new Date(Date.parse(`${d}T00:00:00Z`) + k * DAY).toISOString().slice(0, 10);

// Trạng thái phiếu tại thời điểm `at` (dựng lại từ created_at/completed_at; phiếu hủy không tính)
const openAt = (t: RawTicket, at: number) =>
  t.status !== "cancelled" && ms(t.created_at) < at && !(t.completed_at && ms(t.completed_at) < at) && !(t.status === "done" && !t.completed_at);
const overdueAt = (t: RawTicket, at: number) => openAt(t, at) && !!t.scheduled_end && ms(t.scheduled_end) < at;

export function buildDashboard(
  { tickets, techs, devices, plans }: { tickets: RawTicket[]; techs: RawTech[] | null; devices: RawDevice[]; plans: RawPlan[] },
  { now = Date.now() }: { now?: number } = {},
): DashData {
  const today = dayKey(new Date(now));
  const month = today.slice(0, 7), prevMonth = addMonth(month, -1);
  const open = tickets.filter(isOpen);
  const doneDays = tickets.filter((t) => t.completed_at).map((t) => ({ t, d: dayKey(t.completed_at!) }));
  const count = (f: (t: RawTicket, at: number) => boolean, at: number) => tickets.filter((t) => f(t, at)).length;

  // Trạng thái thiết bị suy ra từ phiếu đang mở trên thiết bị (không có cột trạng thái riêng)
  const stateOf = new Map<string, DeviceState>();
  const weight: Record<DeviceState, number> = { ok: 0, pending: 1, parts: 2, repair: 3 };
  for (const t of open) {
    if (!t.device_id) continue;
    const s: DeviceState = t.status === "in_progress" ? "repair" : t.status === "waiting_parts" ? "parts" : "pending";
    if (weight[s] > weight[stateOf.get(t.device_id) ?? "ok"]) stateOf.set(t.device_id, s);
  }
  const by = (["ok", "pending", "repair", "parts"] as DeviceState[]).map((k) => ({ k, n: devices.filter((d) => (stateOf.get(d.id) ?? "ok") === k).length }));
  const okN = by[0].n;

  // Hoàn thành tháng này so với cùng kỳ tháng trước (tới cùng ngày)
  const dayOfMonth = today.slice(8);
  const doneMonth = doneDays.filter((x) => x.d.startsWith(month)).length;
  const donePrev = doneDays.filter((x) => x.d.startsWith(prevMonth) && x.d.slice(8) <= dayOfMonth).length;
  const openN = open.length, overdueN = count(overdueAt, now);

  // 6 tháng gần nhất: phiếu tạo mới và hoàn thành
  const months = Array.from({ length: 6 }, (_, i) => {
    const m = addMonth(month, i - 5);
    return { m, label: `T${+m.slice(5)}`, created: tickets.filter((t) => dayKey(t.created_at).startsWith(m)).length, done: doneDays.filter((x) => x.d.startsWith(m)).length };
  });

  // Đúng hạn + thời gian xử lý trung bình của 90 ngày gần nhất
  const activePlans = [...plans].sort((a, b) => a.next_due.localeCompare(b.next_due));

  // Thiết bị cần chú ý: phiếu quá hạn/khẩn cấp đang mở, hoặc sửa nhiều lần trong 90 ngày
  const devName = new Map(devices.map((d) => [d.id, d]));
  const attention: DashData["attention"] = [];
  const seen = new Set<string>();
  const place = (d?: RawDevice | null, t?: RawTicket) => [d?.location ?? t?.devices?.location, d?.customers?.name ?? t?.customers?.name].filter(Boolean).join(" · ");
  for (const t of [...open].sort((a, b) => rank[a.priority] - rank[b.priority])) {
    if (!t.device_id || seen.has(t.device_id)) continue;
    const late = !!t.scheduled_end && ms(t.scheduled_end) < now;
    if (!late && t.priority !== "urgent") continue;
    seen.add(t.device_id);
    const d = devName.get(t.device_id);
    attention.push({ id: t.device_id, name: d?.name ?? t.devices?.name ?? t.title, place: place(d, t), reason: late ? `Quá hạn: ${t.title}` : `Khẩn cấp: ${t.title}`, tone: "danger" });
  }
  const repairs = new Map<string, number>();
  for (const t of tickets) if (t.device_id && t.status !== "cancelled" && ms(t.created_at) > now - 90 * DAY) repairs.set(t.device_id, (repairs.get(t.device_id) ?? 0) + 1);
  for (const [id, n] of [...repairs].sort((a, b) => b[1] - a[1])) {
    if (n < 2 || seen.has(id)) continue;
    seen.add(id);
    const d = devName.get(id);
    attention.push({ id, name: d?.name ?? "Thiết bị", place: place(d), reason: `${n} lần sửa trong 90 ngày`, tone: "warning" });
  }
  for (const t of open) {
    if (!t.device_id || seen.has(t.device_id) || t.status !== "waiting_parts") continue;
    seen.add(t.device_id);
    const d = devName.get(t.device_id);
    attention.push({ id: t.device_id, name: d?.name ?? t.devices?.name ?? t.title, place: place(d, t), reason: "Đang chờ linh kiện", tone: "info" });
  }

  const avatars = new Map((techs ?? []).map((p) => [p.id, p.avatar_path]));
  const rows: Row[] = tickets
    .filter((t) => t.status !== "cancelled")
    .slice(0, 60)
    .map((t) => ({
      id: t.id, code: t.code, title: t.title, device: t.devices?.name ?? t.title, catalogId: t.devices?.catalog_id ?? null, model: t.devices?.model ?? null,
      place: t.devices?.location ?? "", customer: t.customers?.name ?? "", status: t.status, priority: t.priority, created: t.created_at,
      overdue: isOpen(t) && !!t.scheduled_end && ms(t.scheduled_end) < now, tech: t.technician?.full_name ?? null, techAvatar: t.technician_id ? avatars.get(t.technician_id) ?? null : null,
    }));

  const scheduledToday = tickets.filter((t) => t.status !== "cancelled" && t.scheduled_start && dayKey(t.scheduled_start) === today)
    .sort((a, b) => a.scheduled_start!.localeCompare(b.scheduled_start!));

  // Số liệu biểu đồ
  const since90 = now - 90 * DAY;
  const recent = tickets.filter((t) => t.status !== "cancelled" && ms(t.created_at) > since90);
  const doneByDay = new Map<string, number>();
  for (const x of doneDays) doneByDay.set(x.d, (doneByDay.get(x.d) ?? 0) + 1);
  const createdByDay = new Map<string, number>();
  for (const t of tickets) { const d = dayKey(t.created_at); createdByDay.set(d, (createdByDay.get(d) ?? 0) + 1); }
  const daily = Array.from({ length: 60 }, (_, i) => {
    const d = addDay(today, i - 59);
    return { d, label: `${+d.slice(8)}/${+d.slice(5, 7)}`, created: createdByDay.get(d) ?? 0, done: doneByDay.get(d) ?? 0 };
  });
  const tally = (keys: string[]) => { const m = new Map<string, number>(); for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
  const top = (pairs: [string, number][], k: number) => {
    const head = pairs.slice(0, k).map(([name, n]) => ({ name, n }));
    const rest = pairs.slice(k).reduce((a, [, n]) => a + n, 0);
    return rest ? [...head, { name: "Khác", n: rest }] : head;
  };
  const byStatus = (["new", "assigned", "in_progress", "waiting_parts", "done"] as TicketStatus[]).map((k) => ({ k, n: recent.filter((t) => t.status === k).length }));
  const byPriority = (["urgent", "high", "normal", "low"] as Priority[]).map((k) => ({ k, n: open.filter((t) => t.priority === k).length }));
  const byCustomer = top(tally(recent.map((t) => t.customers?.name ?? "Chưa ghi khách")), 8);
  const topDevices = top(tally(recent.filter((t) => t.device_id).map((t) => devName.get(t.device_id!)?.name ?? t.devices?.name ?? "Thiết bị")), 8).filter((x) => x.name !== "Khác");

  return {
    daily, byStatus, byPriority, byCustomer, topDevices,
    kpi: {
      open: { n: openN, delta: openN - count(openAt, now - 7 * DAY), sub: "so với 7 ngày trước" },
      overdue: { n: overdueN, delta: overdueN - count(overdueAt, now - 7 * DAY), sub: "so với 7 ngày trước" },
      done: { n: doneMonth, delta: doneMonth - donePrev, sub: "so với cùng kỳ tháng trước" },
      devicesOk: { n: okN, delta: null, sub: devices.length ? `${Math.round((okN / devices.length) * 100)}% trên ${devices.length} thiết bị` : "Chưa có thiết bị" },
      month: +month.slice(5),
    },
    summary: { overdue: overdueN, urgent: open.filter((t) => t.priority === "urgent").length, today: scheduledToday.filter((t) => t.status !== "done").length },
    months,
    devices: { total: devices.length, by },
    plans: activePlans.slice(0, 5).map((p) => ({
      id: p.id, title: p.title, place: [p.devices?.name, p.customers?.name].filter(Boolean).join(" · "), due: p.next_due,
      days: Math.round((Date.parse(`${p.next_due}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY),
    })),
    attention: attention.slice(0, 5),
    techs: techs && techs.map((p) => {
      const mine = open.filter((t) => t.technician_id === p.id);
      const state = mine.some((t) => t.status === "in_progress") ? "repair" : scheduledToday.some((t) => t.technician_id === p.id && isOpen(t)) ? "busy" : "free";
      return { id: p.id, name: p.full_name, avatar: p.avatar_path, state, open: mine.length, done: doneDays.filter((x) => x.t.technician_id === p.id && x.d.startsWith(month)).length } as const;
    }).sort((a, b) => b.open - a.open || b.done - a.done),
    rows,
    today: scheduledToday.map((t) => {
      const s = ms(t.scheduled_start!), e = t.scheduled_end ? ms(t.scheduled_end) : s + 2 * 36e5;
      return {
        id: t.id, time: fmtTime(t.scheduled_start), title: t.title, tech: t.technician?.full_name ?? "Chưa phân công", status: t.status,
        place: [t.devices?.location, t.customers?.name].filter(Boolean).join(" · "), live: isOpen(t) && now >= s && now < e,
      };
    }),
  };
}
