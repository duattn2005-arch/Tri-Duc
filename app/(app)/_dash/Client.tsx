"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { ArrowDown, ArrowUp, Bell, Building2, ChevronDown, Cpu, Moon, Search, Sun, Sunset, UserRound, Wrench } from "lucide-react";
import { CountUp } from "@/components/CountUp";
import type { DashData, Stat } from "./data";

const tz = "Asia/Ho_Chi_Minh";

// Header trang: lời chào theo giờ VN, ngày tiếng Việt; máy tính có ô tìm kiếm (Ctrl K), chuông, avatar
export function Topbar({ name, unit, unread }: { name: string; unit: string; unread: number }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  const h = +now.toLocaleString("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" });
  const [hello, Icon, iconCls] = h < 11 ? ["Chào buổi sáng", Sun, "text-amber-400"] : h < 18 ? ["Chào buổi chiều", Sunset, "text-orange-400"] : ["Chào buổi tối", Moon, "text-indigo-400"];
  const date = now.toLocaleDateString("vi-VN", { timeZone: tz, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const first = name.trim().split(" ").pop() || "bạn";

  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 mb-4 lg:mb-5">
      <div className="min-w-0">
        <p className="text-[13px] text-muted">Trung tâm điều hành</p>
        <h1 className="text-[26px] lg:text-[32px] font-bold tracking-tight leading-tight flex items-center gap-2" suppressHydrationWarning>
          {hello}, {first}<Icon className={`w-7 h-7 lg:w-8 lg:h-8 shrink-0 ${iconCls}`} />
        </h1>
        <p className="text-[13px] text-muted mt-1 first-letter:uppercase" suppressHydrationWarning>{date}<span className="mx-2 text-line-strong">|</span>{unit}</p>
      </div>
      <div className="hidden lg:flex items-center gap-3">
        <form action="/phieu" className="relative w-[360px] xl:w-[420px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
          <input ref={input} name="q" placeholder="Tìm phiếu sửa chữa theo mã, tiêu đề…" aria-label="Tìm kiếm" className="w-full h-11 pl-10 pr-16 rounded-2xl bg-surface border border-line text-sm shadow-[0_1px_2px_rgba(16,24,40,0.03)] focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/15" />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted bg-soft border border-line rounded-md px-1.5 py-0.5 font-sans">Ctrl K</kbd>
        </form>
        <Link href="/thong-bao" aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"} className="relative w-11 h-11 rounded-2xl bg-surface border border-line flex items-center justify-center text-muted hover:text-primary transition">
          <Bell className="w-5 h-5" />
          {unread > 0 && <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-danger ring-2 ring-surface" />}
        </Link>
        <button type="button" onClick={() => window.dispatchEvent(new Event("open-account-menu"))} className="flex items-center gap-2 h-11 pl-1.5 pr-3 rounded-2xl bg-surface border border-line hover:border-primary-line transition" aria-label="Tài khoản">
          <span className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center text-sm font-bold">{first[0]}</span>
          <span className="text-sm font-semibold">{first}</span>
          <ChevronDown className="w-4 h-4 text-muted" />
        </button>
      </div>
    </header>
  );
}

// Hình minh họa: chữ thập y tế phát sáng giữa các vòng đồng tâm, nhãn nổi trôi nhẹ, chấm sáng chạy theo quỹ đạo
const labels = [
  { text: "Thiết bị", icon: Cpu, cls: "left-[4%] top-[14%]", d: 0 },
  { text: "Kỹ thuật viên", icon: Wrench, cls: "right-[0%] top-[22%]", d: 0.8 },
  { text: "Bệnh viện", icon: Building2, cls: "left-[10%] bottom-[14%]", d: 1.6 },
  { text: "Người bệnh", icon: UserRound, cls: "right-[2%] bottom-[18%]", d: 2.4 },
];
export function HeroArt({ className = "" }: { className?: string }) {
  const still = useReducedMotion();
  const orbit = (r: number, dur: number, from: number) => (
    <g transform={`rotate(${from} 200 130)`}>
      <circle cx={200 + r} cy={130} r={4} fill="#22b3c0" filter="url(#dot-glow)">
        {!still && <animateTransform attributeName="transform" type="rotate" from="0 200 130" to="360 200 130" dur={`${dur}s`} repeatCount="indefinite" />}
      </circle>
    </g>
  );
  return (
    <div className={`relative ${className}`} aria-hidden>
      <svg viewBox="0 0 400 260" className="w-full h-full">
        <defs>
          <radialGradient id="core" cx="50%" cy="45%" r="60%"><stop offset="0%" stopColor="#ffffff" /><stop offset="55%" stopColor="#c8f3f7" /><stop offset="100%" stopColor="#7fdbe4" stopOpacity="0" /></radialGradient>
          <linearGradient id="cross" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#5fe0ea" /><stop offset="100%" stopColor="#0e9aa7" /></linearGradient>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8" /></filter>
          <filter id="dot-glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="1.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {[118, 92, 66].map((r, i) => <circle key={r} cx="200" cy="130" r={r} fill="none" stroke="#0e7c86" strokeOpacity={0.1 + i * 0.05} strokeDasharray={i === 0 ? "2 6" : undefined} />)}
        <motion.circle cx="200" cy="130" r="48" fill="url(#core)" animate={still ? undefined : { r: [46, 52, 46], opacity: [0.85, 1, 0.85] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }} />
        <g filter="url(#glow)" opacity="0.7"><path d="M188 104h24v14h14v24h-14v14h-24v-14h-14v-24h14z" fill="#38c9d5" /></g>
        <path d="M190 106a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v14h14a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4h-14v14a4 4 0 0 1-4 4h-12a4 4 0 0 1-4-4v-14h-14a4 4 0 0 1-4-4v-12a4 4 0 0 1 4-4h14z" fill="url(#cross)" />
        <path d="M194 108h12v16h16v12" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
        {orbit(118, 22, 0)}{orbit(92, 16, 140)}{orbit(66, 11, 260)}
      </svg>
      {labels.map(({ text, icon: I, cls, d }) => (
        <motion.span key={text} className={`absolute ${cls} inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-surface/90 border border-line shadow-[0_4px_14px_-6px_rgba(15,60,70,0.25)] text-xs font-medium text-fg whitespace-nowrap`}
          animate={still ? undefined : { y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: d }}>
          <I className="w-3.5 h-3.5 text-primary" />{text}
        </motion.span>
      ))}
    </div>
  );
}

// Badge % so với tháng trước; `goodUp=false` khi tăng là xấu (quá hạn, tồn đọng)
function Delta({ v, goodUp = true }: { v: number | null; goodUp?: boolean }) {
  if (v == null) return null;
  if (v === 0) return <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-soft text-muted text-xs font-semibold tabular-nums">0%</span>;
  const good = v > 0 === goodUp;
  const A = v > 0 ? ArrowUp : ArrowDown;
  return <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-xs font-semibold tabular-nums ${good ? "bg-emerald-50 text-emerald-700" : "bg-danger-soft text-danger"}`}><A className="w-3 h-3" />{Math.abs(v)}%</span>;
}

const monthLabel = (m: string) => `Tháng ${+m.slice(5)}/${m.slice(0, 4)}`;

export function PerfCard({ perf }: { perf: DashData["perf"] }) {
  const router = useRouter();
  const still = useReducedMotion();
  const R = 52, C = 2 * Math.PI * R;
  const rows: [string, string, Stat, boolean][] = [["Hoàn thành", "bg-emerald-500", perf.done, true], ["Quá hạn", "bg-danger", perf.overdue, false], ["Đang xử lý", "bg-slate-400", perf.active, false]];
  return (
    <section className="card p-4 lg:p-5 flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-[17px] font-semibold">Hiệu suất tháng</h2>
        <select value={perf.month} onChange={(e) => router.push(`/?thang=${e.target.value}`, { scroll: false })} aria-label="Chọn tháng"
          className="h-9 pl-3 pr-8 rounded-xl border border-line bg-surface text-[13px] text-muted focus:outline-none focus:border-primary">
          {perf.months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-[auto_1fr] items-center gap-3 sm:gap-4">
        <div className="relative w-[112px] h-[112px] sm:w-[132px] sm:h-[132px]">
          <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90">
            <circle cx="64" cy="64" r={R} fill="none" stroke="var(--c-soft)" strokeWidth="11" />
            <motion.circle cx="64" cy="64" r={R} fill="none" stroke="var(--c-primary)" strokeWidth="11" strokeLinecap="round" strokeDasharray={C}
              initial={{ strokeDashoffset: still ? C * (1 - perf.rate / 100) : C }} animate={{ strokeDashoffset: C * (1 - perf.rate / 100) }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[26px] sm:text-[30px] font-bold leading-none"><CountUp value={perf.rate} ms={1100} /><span className="text-base">%</span></span>
            <span className="text-xs text-muted mt-1 leading-tight">Tỷ lệ<br />hoàn thành</span>
          </div>
        </div>
        <ul className="space-y-3 min-w-0">
          {rows.map(([label, dot, s, goodUp]) => (
            <li key={label} className="grid grid-cols-[1fr_auto_auto] items-center gap-1.5 sm:gap-2">
              <span className="flex items-center gap-2 text-[13px] text-muted min-w-0"><i className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />{label}</span>
              <span className="font-bold tabular-nums text-right"><CountUp value={s.n} /></span>
              <span className="min-w-[44px] text-right"><Delta v={s.delta} goodUp={goodUp} /></span>
            </li>
          ))}
        </ul>
      </div>
      <div className="h-[120px] mt-3 -mx-1 flex-1 min-h-[110px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={perf.series} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
            <defs><linearGradient id="perf-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0e7c86" stopOpacity={0.28} /><stop offset="100%" stopColor="#0e7c86" stopOpacity={0} /></linearGradient></defs>
            <XAxis dataKey="m" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 11, fill: "var(--c-muted)" }} />
            <Tooltip cursor={{ stroke: "var(--c-line-strong)" }} content={<ChartTip unit="phiếu hoàn thành" />} />
            <Area type="monotone" dataKey="n" stroke="#0e7c86" strokeWidth={2.25} fill="url(#perf-fill)" isAnimationActive={!still} activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function ChartTip({ active, payload, label, unit }: { active?: boolean; payload?: { value: number }[]; label?: string; unit: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-surface border border-line shadow-[0_8px_24px_-10px_rgba(15,60,70,0.3)] px-3 py-2 text-center">
      <p className="text-sm font-bold">{payload[0].value} {unit}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

const ranges = [["7", "7 ngày"], ["30", "30 ngày"], ["90", "3 tháng"], ["365", "1 năm"]] as const;

export function TrendCard({ trend }: { trend: DashData["trend"] }) {
  const [k, setK] = useState<(typeof ranges)[number][0]>("30");
  const still = useReducedMotion();
  const data = trend[k];
  return (
    <section className="card p-4 lg:p-5 h-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="text-[17px] font-semibold flex items-center gap-2"><TrendIcon />Xu hướng phiếu sửa chữa</h2>
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-soft w-full sm:w-auto" role="group" aria-label="Khoảng thời gian">
          {ranges.map(([v, label]) => (
            <button key={v} type="button" onClick={() => setK(v)} aria-pressed={k === v}
              className={`px-3 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap transition ${k === v ? "bg-primary text-white shadow-sm" : "text-muted hover:text-fg"}`}>{label}</button>
          ))}
        </div>
      </div>
      <div className="h-[220px] -ml-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
            <defs><linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#14a3ae" stopOpacity={0.25} /><stop offset="100%" stopColor="#14a3ae" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--c-line)" strokeDasharray="3 4" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={18} tick={{ fontSize: 11, fill: "var(--c-muted)" }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} tick={{ fontSize: 11, fill: "var(--c-muted)" }} />
            <Tooltip cursor={{ stroke: "var(--c-primary)", strokeDasharray: "3 3" }} content={<ChartTip unit="phiếu" />} />
            <Area key={k} type="monotone" dataKey="n" stroke="#14a3ae" strokeWidth={2.25} fill="url(#trend-fill)" isAnimationActive={!still}
              dot={data.length <= 31 ? { r: 2.5, fill: "#fff", stroke: "#14a3ae", strokeWidth: 1.5 } : false} activeDot={{ r: 6, fill: "#fff", stroke: "#14a3ae", strokeWidth: 2.5 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

const TrendIcon = () => (
  <svg viewBox="0 0 20 20" className="w-5 h-5 text-primary" fill="currentColor" aria-hidden><rect x="2" y="11" width="3" height="7" rx="1" /><rect x="8.5" y="7" width="3" height="11" rx="1" /><rect x="15" y="3" width="3" height="15" rx="1" /></svg>
);
