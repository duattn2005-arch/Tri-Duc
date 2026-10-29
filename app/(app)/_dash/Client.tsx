"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowRight, Bell, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Cpu, FlaskConical, HeartPulse, LineChart, MapPin,
  Microscope, Moon, Scan, Search, Sun, Sunset, Syringe, Waves, Wind, type LucideIcon,
} from "lucide-react";
import { CountUp } from "@/components/CountUp";
import { ThemeButton } from "@/components/ThemeToggle";
import { Empty, PriorityBadge, StatusBadge, UserAvatar } from "@/components/ui";
import type { DashData, Kpi, QueueItem } from "./data";

const tz = "Asia/Ho_Chi_Minh";

// Header trang: lời chào gradient theo giờ VN + icon động, tóm tắt từ dữ liệu thật; máy tính có ô tìm kiếm (Ctrl K), theme, chuông, avatar
export function Topbar({ name, avatar, unread, summary }: { name: string; avatar?: string | null; unread: number; summary: DashData["summary"] }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  const h = +now.toLocaleString("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" });
  const [hello, Icon, iconCls] = h < 11 ? ["Chào buổi sáng", Sun, "text-amber-400 animate-sun"] : h < 18 ? ["Chào buổi chiều", Sunset, "text-orange-400 animate-float"] : ["Chào buổi tối", Moon, "text-indigo-400 animate-moon"];
  const date = now.toLocaleDateString("vi-VN", { timeZone: tz, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const first = name.trim().split(" ").pop() || "bạn";

  // Chuông rung nhẹ khi có thông báo mới (và một lần khi mở trang nếu đang có chưa đọc)
  const prev = useRef(-1);
  const [ring, setRing] = useState(0);
  useEffect(() => {
    if (unread > 0 && unread > prev.current) setRing((r) => r + 1);
    prev.current = unread;
  }, [unread]);

  const parts = [
    summary.overdue && <b key="o" className="text-danger font-semibold">{summary.overdue} phiếu quá hạn</b>,
    summary.urgent && <b key="u" className="text-danger font-semibold">{summary.urgent} phiếu khẩn cấp</b>,
    summary.today && <b key="t" className="text-fg font-semibold">{summary.today} lịch hẹn hôm nay</b>,
  ].filter(Boolean);

  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 mb-4 lg:mb-6">
      <div className="min-w-0">
        <p className="text-[13px] text-muted first-letter:uppercase" suppressHydrationWarning>{date}</p>
        <h1 className="text-[24px] lg:text-[34px] font-bold tracking-tight leading-tight flex items-center gap-2.5 mt-0.5" suppressHydrationWarning>
          <span className="text-grad">{hello}, {first}</span><Icon className={`w-7 h-7 lg:w-9 lg:h-9 shrink-0 ${iconCls}`} />
        </h1>
        <p className="text-sm text-muted mt-1 text-pretty">
          {parts.length ? <>Hôm nay có {parts.map((p, i) => <span key={i}>{i ? (i === parts.length - 1 ? " và " : ", ") : ""}{p}</span>)}.</> : "Mọi việc đang trong tầm kiểm soát. Không có phiếu quá hạn hay khẩn cấp."}
        </p>
      </div>
      <div className="hidden lg:flex items-center gap-2.5">
        <button type="button" onClick={() => window.dispatchEvent(new Event("open-command"))} className="group flex items-center gap-2.5 w-[300px] xl:w-[380px] h-11 pl-3.5 pr-2 rounded-2xl card text-sm text-subtle hover:border-primary-line transition" aria-label="Tìm kiếm (Ctrl K)">
          <Search className="w-4 h-4" /><span className="flex-1 text-left">Tìm phiếu, trang, thao tác…</span>
          <kbd className="text-xs text-muted bg-soft border border-line rounded-md px-1.5 py-0.5 font-sans">Ctrl K</kbd>
        </button>
        <ThemeButton className="w-11 h-11 card" />
        <Link href="/thong-bao" aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"} className="relative w-11 h-11 rounded-2xl card flex items-center justify-center text-muted hover:text-primary transition">
          <Bell key={ring} className={`w-5 h-5 ${ring ? "animate-bell" : ""}`} />
          {unread > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-accent text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-bg tabular-nums">{unread > 99 ? "99+" : unread}</span>}
        </Link>
        <button type="button" onClick={() => window.dispatchEvent(new Event("open-account-menu"))} className="flex items-center gap-2 h-11 pl-1.5 pr-3 rounded-2xl card hover:border-primary-line transition" aria-label="Tài khoản">
          <span className="rounded-full p-[2px] bg-grad"><UserAvatar name={name} path={avatar} size={30} className="bg-primary text-white ring-2 ring-surface" /></span>
          <span className="text-sm font-semibold">{first}</span>
          <ChevronDown className="w-4 h-4 text-muted" />
        </button>
      </div>
    </header>
  );
}

// Đường xu hướng 7 ngày nhỏ (SVG, cong mượt)
function Sparkline({ data }: { data: number[] }) {
  const id = useId();
  const max = Math.max(...data, 1), W = 100, H = 30;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * W, H - 3 - (v / max) * (H - 6)]);
  const d = pts.map(([x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = pts[i - 1], cx = (px + x) / 2;
    return `C${cx},${py} ${cx},${y} ${x},${y}`;
  }).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-8" aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fff" stopOpacity="0.35" /><stop offset="100%" stopColor="#fff" stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L${W},${H} L0,${H} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke="#fff" strokeWidth="1.75" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// Thẻ KPI trên hero: số count-up, sparkline 7 ngày, so sánh tuần trước, bấm để lọc danh sách phiếu
export function KpiCard({ label, kpi, icon, href, goodUp, alert = false }: { label: string; kpi: Kpi; icon: React.ReactNode; href: string; goodUp: boolean | null; alert?: boolean }) {
  const d = kpi.delta;
  const tone = !d || goodUp == null ? "bg-white/15 text-white" : (d > 0) === goodUp ? "bg-emerald-300/20 text-emerald-100" : "bg-rose-300/25 text-rose-100";
  return (
    <Link href={href} className="group relative block rounded-2xl bg-white/10 border border-white/20 p-3.5 lg:p-4 text-white transition duration-200 hover:-translate-y-1 hover:bg-white/[0.16] hover:shadow-[0_16px_32px_-14px_rgba(0,0,0,0.45)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-white">
      {alert && kpi.n > 0 && <span className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-[#ff5a5f] text-[#ff5a5f] animate-pulse-dot" aria-label="Có phiếu quá hạn" />}
      <div className="flex items-center gap-2.5">
        <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px]">{icon}</span>
        <p className="text-[13px] lg:text-sm font-medium text-white/90 leading-snug">{label}</p>
      </div>
      <div className="flex items-end justify-between gap-2 mt-3">
        <span className="text-[32px] lg:text-[38px] font-bold leading-none tabular-nums tracking-tight"><CountUp value={kpi.n} ms={900} /></span>
        <ArrowRight className="w-4 h-4 mb-1 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
      </div>
      <div className="mt-2 -mx-0.5"><Sparkline data={kpi.spark} /></div>
      <p className="mt-1.5"><span className={`inline-block px-2 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap ${tone}`}>
        {d == null ? "—" : d === 0 ? "Bằng tuần trước" : <>{d > 0 ? "+" : "−"}{Math.abs(d)} so<span className="hidden sm:inline"> với</span> tuần trước</>}
      </span></p>
    </Link>
  );
}

// Chọn tháng dạng bảng: đổi năm ‹ ›, lưới 12 tháng; tháng tương lai bị khóa
function MonthPicker({ value, max }: { value: string; max: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(+value.slice(0, 4));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  const pick = (m: string) => { setOpen(false); router.push(m === max ? "/" : `/?thang=${m}`, { scroll: false }); };
  const maxY = +max.slice(0, 4);
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => { setYear(+value.slice(0, 4)); setOpen(!open); }} aria-expanded={open} aria-haspopup="dialog"
        className="inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-line bg-surface text-[13px] font-medium text-muted hover:border-primary-line transition">
        <CalendarDays className="w-4 h-4 text-primary" />{monthLabel(value)}<ChevronDown className={`w-4 h-4 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="dialog" aria-label="Chọn tháng" className="animate-fade absolute right-0 top-11 z-30 w-64 p-3 rounded-2xl bg-surface border border-line shadow-[0_12px_32px_-12px_rgba(15,60,70,0.3)]">
          <div className="flex items-center justify-between mb-2">
            <button type="button" onClick={() => setYear(year - 1)} disabled={year <= 2020} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:bg-soft disabled:opacity-30" aria-label="Năm trước"><ChevronLeft className="w-4 h-4" /></button>
            <span className="text-sm font-semibold">Năm {year}</span>
            <button type="button" onClick={() => setYear(year + 1)} disabled={year >= maxY} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:bg-soft disabled:opacity-30" aria-label="Năm sau"><ChevronRight className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {Array.from({ length: 12 }, (_, i) => {
              const m = `${year}-${String(i + 1).padStart(2, "0")}`;
              const on = m === value;
              return (
                <button key={m} type="button" disabled={m > max} onClick={() => pick(m)}
                  className={`h-9 rounded-lg text-[13px] font-medium transition disabled:opacity-30 disabled:cursor-not-allowed ${on ? "bg-grad text-white" : m === max ? "text-primary border border-primary-line hover:bg-primary-soft" : "text-fg hover:bg-soft"}`}>T{i + 1}</button>
              );
            })}
          </div>
          {value !== max && <button type="button" onClick={() => pick(max)} className="mt-2 w-full h-8 rounded-lg text-[13px] font-medium text-primary hover:bg-primary-soft">Về tháng này</button>}
        </div>
      )}
    </div>
  );
}

const monthLabel = (m: string) => `Tháng ${+m.slice(5)}/${m.slice(0, 4)}`;
const hours = (h: number) => (h < 1 ? `${Math.max(1, Math.round(h * 60))} phút` : h < 48 ? `${Math.round(h)} giờ` : `${Math.round(h / 24)} ngày`);

// Hiệu suất tháng: vòng tỷ lệ hoàn thành (gradient, vẽ dần, glow) + đúng hạn/thời gian xử lý + biểu đồ theo tuần
export function PerfCard({ perf }: { perf: DashData["perf"] }) {
  const still = useReducedMotion();
  const R = 52, C = 2 * Math.PI * R;
  const empty = perf.weeks.every((w) => !w.created && !w.done);
  return (
    <section className="card p-4 lg:p-5 flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-[17px] font-semibold flex items-center gap-2.5"><span className="icon-tile w-8 h-8 text-primary"><LineChart className="w-[18px] h-[18px]" /></span>Hiệu suất tháng</h2>
        <MonthPicker value={perf.month} max={perf.maxMonth} />
      </div>
      <div className="grid sm:grid-cols-[auto_1fr] gap-4 lg:gap-6 items-center flex-1">
        <div className="flex sm:flex-col items-center gap-4 sm:gap-3">
          <div className="relative w-[124px] h-[124px] lg:w-[140px] lg:h-[140px] shrink-0">
            <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90 drop-shadow-[0_6px_14px_rgba(8,145,178,0.35)]">
              <defs><linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#14b8a6" /><stop offset="55%" stopColor="#0891b2" /><stop offset="100%" stopColor="#2563eb" /></linearGradient></defs>
              <circle cx="64" cy="64" r={R} fill="none" stroke="var(--c-soft)" strokeWidth="12" />
              <motion.circle cx="64" cy="64" r={R} fill="none" stroke="url(#ring-grad)" strokeWidth="12" strokeLinecap="round" strokeDasharray={C}
                initial={{ strokeDashoffset: still ? C * (1 - perf.rate / 100) : C }} animate={{ strokeDashoffset: C * (1 - perf.rate / 100) }} transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[30px] lg:text-[34px] font-bold leading-none tabular-nums"><CountUp value={perf.rate} ms={1200} /><span className="text-base">%</span></span>
              <span className="text-xs text-muted mt-1 leading-tight">hoàn thành</span>
            </div>
          </div>
          <dl className="grid grid-cols-1 gap-2 text-[13px] min-w-0 flex-1 sm:w-full">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-soft/70 px-3 py-2"><dt className="text-muted">Đúng hạn</dt><dd className="font-bold tabular-nums">{perf.onTime == null ? "—" : `${perf.onTime}%`}</dd></div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-soft/70 px-3 py-2"><dt className="text-muted">Xử lý TB</dt><dd className="font-bold tabular-nums">{perf.avgHours == null ? "—" : hours(perf.avgHours)}</dd></div>
          </dl>
        </div>
        <div className="min-w-0 h-full flex flex-col">
          <div className="flex items-center gap-4 text-xs text-muted mb-1">
            <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-full bg-[#06b6d4]" />Tạo mới</span>
            <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-full bg-[#0e7c86]" />Hoàn thành</span>
            <span className="ml-auto">theo tuần</span>
          </div>
          {empty ? <Empty bare icon={LineChart}>Chưa có phiếu nào trong {monthLabel(perf.month).toLowerCase()}.</Empty> : (
            <div className="h-[200px] lg:flex-1 lg:min-h-[200px] -ml-3">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={perf.weeks} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="wk-created" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#06b6d4" stopOpacity={0.3} /><stop offset="100%" stopColor="#06b6d4" stopOpacity={0} /></linearGradient>
                    <linearGradient id="wk-done" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0e7c86" stopOpacity={0.35} /><stop offset="100%" stopColor="#0e7c86" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--c-line)" strokeDasharray="3 4" />
                  <XAxis dataKey="w" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 12, fill: "var(--c-muted)" }} padding={{ left: 8, right: 8 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={30} tick={{ fontSize: 12, fill: "var(--c-muted)" }} />
                  <Tooltip cursor={{ stroke: "var(--c-primary)", strokeDasharray: "3 3" }} content={<WeekTip />} />
                  <Area type="monotone" dataKey="created" name="Tạo mới" stroke="#06b6d4" strokeWidth={2.25} fill="url(#wk-created)" isAnimationActive={!still} dot={{ r: 3, fill: "var(--c-surface)", stroke: "#06b6d4", strokeWidth: 2 }} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--c-surface)" }} />
                  <Area type="monotone" dataKey="done" name="Hoàn thành" stroke="#0e7c86" strokeWidth={2.5} fill="url(#wk-done)" isAnimationActive={!still} dot={{ r: 3, fill: "var(--c-surface)", stroke: "#0e7c86", strokeWidth: 2 }} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--c-surface)" }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function WeekTip({ active, payload }: { active?: boolean; payload?: { value: number; name: string; color: string; payload: DashData["perf"]["weeks"][number] }[] }) {
  if (!active || !payload?.length) return null;
  const w = payload[0].payload;
  return (
    <div className="rounded-xl glass border border-line shadow-[0_12px_28px_-10px_rgba(15,60,70,0.35)] px-3 py-2 text-[13px] min-w-[150px]">
      <p className="font-semibold">{w.w} <span className="text-muted font-normal">({w.range})</span></p>
      {payload.map((p) => <p key={p.name} className="flex items-center gap-2 mt-1"><i className="w-2 h-2 rounded-full" style={{ background: p.color }} /><span className="text-muted flex-1">{p.name}</span><b className="tabular-nums">{p.value}</b></p>)}
    </div>
  );
}

// Biểu tượng theo loại thiết bị (đoán theo tên)
const deviceIcons: [RegExp, LucideIcon][] = [
  [/thở/i, Wind], [/x-?quang|ct\b|mri|cộng hưởng/i, Scan], [/siêu âm/i, Waves], [/monitor|theo dõi|điện tim|ecg|sốc tim/i, HeartPulse],
  [/bơm|tiêm|truyền/i, Syringe], [/hiển vi/i, Microscope], [/sinh hóa|huyết học|xét nghiệm|nước tiểu|điện giải|miễn dịch|đông máu|hba1c/i, FlaskConical],
];
const deviceIcon = (name: string) => deviceIcons.find(([r]) => r.test(name))?.[1] ?? Cpu;
const bar: Record<QueueItem["priority"], string> = { urgent: "bg-danger", high: "bg-orange-500", normal: "bg-primary", low: "bg-slate-300" };

const tabs = [["all", "Tất cả"], ["urgent", "Khẩn cấp"], ["overdue", "Quá hạn"], ["doing", "Đang sửa"]] as const;
type Tab = (typeof tabs)[number][0];
const match: Record<Tab, (t: QueueItem) => boolean> = { all: () => true, urgent: (t) => t.priority === "urgent", overdue: (t) => t.overdue, doing: (t) => t.status === "in_progress" };
const seeAll: Record<Tab, string> = { all: "/phieu?trang_thai=mo", urgent: "/phieu?trang_thai=mo&uu_tien=urgent", overdue: "/phieu?trang_thai=qua_han", doing: "/phieu?trang_thai=in_progress" };

// Phiếu cần xử lý: tab lọc nhanh có indicator trượt, thanh màu theo mức độ, danh sách hiện lần lượt
export function QueueCard({ queue, icon }: { queue: QueueItem[]; icon: React.ReactNode }) {
  const [tab, setTab] = useState<Tab>("all");
  const list = queue.filter(match[tab]).slice(0, 6);
  return (
    <section className="card p-4 lg:p-5 h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="text-[17px] font-semibold flex items-center gap-2.5">{icon}Phiếu cần xử lý</h2>
        <Link href={seeAll[tab]} className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline shrink-0">Xem tất cả<ArrowRight className="w-4 h-4" /></Link>
      </div>
      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-soft mb-3" role="tablist" aria-label="Lọc phiếu">
        {tabs.map(([k, label]) => {
          const n = queue.filter(match[k]).length;
          return (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`relative h-9 rounded-xl text-[13px] font-semibold transition ${tab === k ? "text-primary-strong" : "text-muted hover:text-fg"}`}>
              {tab === k && <motion.span layoutId="queue-tab" transition={{ type: "spring", stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-xl bg-surface shadow-sm border border-line" />}
              <span className="relative inline-flex items-center gap-1.5 whitespace-nowrap">{label}{n > 0 && <span className={`hidden sm:inline-flex min-w-5 h-5 px-1 rounded-full text-[11px] items-center justify-center tabular-nums ${k === "urgent" || k === "overdue" ? "bg-danger-soft text-danger" : "bg-line/70 text-muted"}`}>{n}</span>}</span>
            </button>
          );
        })}
      </div>
      {list.length ? (
        <motion.ul key={tab} className="grid gap-2" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}>
          {list.map((t) => {
            const DIcon = deviceIcon(`${t.device} ${t.title}`);
            const where = [t.place, t.customer].filter(Boolean).join(" · ");
            return (
              <motion.li key={t.id} variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.2, 0.8, 0.2, 1] } } }}>
                <Link href={`/phieu/${t.id}`} className="group relative flex items-center gap-3 pl-4 pr-3 py-3 rounded-2xl border border-line bg-surface/60 overflow-hidden transition duration-200 hover:bg-surface hover:border-primary-line hover:shadow-[0_10px_24px_-14px_rgba(14,124,134,0.45)]">
                  <span className={`absolute left-0 inset-y-0 w-1 ${bar[t.priority]}`} aria-hidden />
                  <span className="icon-tile w-10 h-10 text-primary self-start sm:self-center"><DIcon className="w-5 h-5" /></span>
                  <div className="min-w-0 flex-1 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">{t.title}</p>
                      <p className="text-[13px] text-muted mt-0.5"><span className="font-mono text-xs">{t.code}</span> · {t.ago}{t.device !== t.title && ` · ${t.device}`}</p>
                      {where && <p className="text-[13px] text-muted mt-0.5 flex items-start gap-1"><MapPin className="w-3.5 h-3.5 mt-[3px] shrink-0 text-subtle" />{where}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2 sm:mt-0 sm:justify-end">
                      <StatusBadge s={t.status} /><PriorityBadge p={t.priority} />
                      {t.overdue && t.priority !== "urgent" && <span className="inline-flex items-center min-h-6 px-2 rounded-full bg-danger-soft text-danger border border-danger/30 text-xs font-semibold whitespace-nowrap">Quá hạn</span>}
                    </div>
                  </div>
                  {t.tech && <span title={t.tech} className="hidden sm:inline-flex"><UserAvatar name={t.tech} path={t.techAvatar} size={30} className="bg-primary-soft text-primary-strong ring-2 ring-surface" /></span>}
                  <ChevronRight className="w-4 h-4 text-subtle shrink-0 transition group-hover:text-primary group-hover:translate-x-1" />
                </Link>
              </motion.li>
            );
          })}
        </motion.ul>
      ) : <Empty bare>{tab === "all" ? "Không có phiếu đang mở. Tuyệt vời!" : "Không có phiếu nào trong mục này."}</Empty>}
    </section>
  );
}
