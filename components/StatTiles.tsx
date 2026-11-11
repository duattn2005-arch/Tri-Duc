import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { CountUp } from "./CountUp";

const Num = ({ value }: { value: number | string }) => (typeof value === "number" ? <CountUp value={value} /> : <span className="tabular-nums">{value}</span>);

// Thẻ 1: nền gradient (tone = "from-… to-…"), số lớn chạy từ 0
export function StatTile({ label, value, note, icon: Icon, tone, href }: { label: string; value: number | string; note?: string; icon: LucideIcon; tone: string; href?: string }) {
  const body = (
    <div className={`relative h-full overflow-hidden rounded-2xl bg-gradient-to-br ${tone} p-5 text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg`}>
      <span aria-hidden className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
      <span aria-hidden className="absolute -right-2 bottom-[-2.5rem] h-20 w-20 rounded-full bg-white/5" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white/85">{label}</p>
          <p className="mt-1.5 text-3xl font-extrabold tracking-tight tabular-nums"><Num value={value} /></p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/25"><Icon className="h-6 w-6" strokeWidth={1.75} /></span>
      </div>
      {note && <p className="relative mt-3 text-xs font-medium text-white/90">{note}</p>}
    </div>
  );
  return href ? <Link href={href} className="block h-full rounded-2xl">{body}</Link> : body;
}

// Băng chào gradient đầu trang: chữ cái đầu, tiêu đề, dòng phụ, số nổi bật bên phải và vòng % (giống Tổng quan MedEQ)
export function HeroBanner({ title, badge, sub, statLabel, statValue, statNote, percent, percentLabel, tone = "from-sky-600 via-sky-500 to-indigo-600 shadow-sky-600/20" }: {
  title: string; badge?: string; sub: React.ReactNode; statLabel?: string; statValue?: string; statNote?: string; percent?: number; percentLabel?: string; tone?: string;
}) {
  const R = 32, C = 2 * Math.PI * R;
  return (
    <div className={`relative mb-4 overflow-hidden rounded-3xl bg-gradient-to-br ${tone} p-5 text-white shadow-lg sm:p-6`}>
      <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10" />
      <span aria-hidden className="pointer-events-none absolute -bottom-24 right-40 h-56 w-56 rounded-full bg-indigo-400/20" />
      <div className="relative flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-2xl font-extrabold ring-1 ring-white/30">{title.charAt(0)}</span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight sm:text-xl">{title}</span>
              {badge && <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-bold ring-1 ring-white/25">{badge}</span>}
            </p>
            <p className="mt-1 text-xs text-white/85 sm:text-sm">{sub}</p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          {statLabel && (
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-white/80">{statLabel}</p>
              <p className="text-lg font-extrabold tabular-nums">{statValue}</p>
              {statNote && <p className="text-[11px] text-white/75">{statNote}</p>}
            </div>
          )}
          {percent != null && (
            <div className="relative h-20 w-20 shrink-0">
              <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden>
                <circle cx="40" cy="40" r={R} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="8" />
                <circle cx="40" cy="40" r={R} fill="none" stroke="white" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(percent / 100) * C} ${C}`} />
              </svg>
              <span className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-extrabold leading-none tabular-nums">{percent}%</span>
                {percentLabel && <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/80">{percentLabel}</span>}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Bảng màu đầy đủ tên class (Tailwind không nhận class ghép chuỗi)
const tones = {
  primary: { bar: "before:bg-primary", icon: "bg-primary-soft text-primary-strong", num: "text-primary-strong" },
  emerald: { bar: "before:bg-emerald-500", icon: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300", num: "text-emerald-700 dark:text-emerald-300" },
  amber: { bar: "before:bg-amber-500", icon: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300", num: "text-amber-700 dark:text-amber-300" },
  rose: { bar: "before:bg-rose-500", icon: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300", num: "text-rose-700 dark:text-rose-300" },
  violet: { bar: "before:bg-violet-500", icon: "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300", num: "text-violet-700 dark:text-violet-300" },
  sky: { bar: "before:bg-sky-500", icon: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300", num: "text-sky-700 dark:text-sky-300" },
  slate: { bar: "before:bg-slate-500", icon: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300", num: "text-slate-700 dark:text-slate-300" },
} as const;

// Thẻ 2: thẻ trắng có vạch màu bên trái; alert = chấm đỏ nhấp nháy cạnh nhãn
export function MiniStat({ label, value, note, icon: Icon, tone, href, alert }: {
  label: string; value: number | string; note?: string; icon: LucideIcon; tone: keyof typeof tones; href?: string; alert?: boolean;
}) {
  const t = tones[tone];
  const cls = `card ${href ? "card-hover" : ""} relative flex h-full items-center gap-3 overflow-hidden p-4 pl-5 before:absolute before:inset-y-0 before:left-0 before:w-1.5 ${t.bar}`;
  const body = <>
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${t.icon}`}><Icon className="h-5 w-5" strokeWidth={1.75} /></span>
    <span className="min-w-0">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        {label}
        {alert && <span className="relative flex h-2 w-2" aria-label="Cần chú ý"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" /></span>}
      </span>
      <span className={`block text-xl font-extrabold tabular-nums ${t.num}`}><Num value={value} /></span>
      {note && <span className="block text-[11px] text-muted">{note}</span>}
    </span>
  </>;
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}
