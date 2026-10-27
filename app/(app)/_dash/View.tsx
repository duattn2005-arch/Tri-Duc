import Link from "next/link";
import {
  AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList,
  MapPin, Users, Wrench, type LucideIcon,
} from "lucide-react";
import { CountUp } from "@/components/CountUp";
import { MoreMenu } from "@/components/MoreMenu";
import { StaggerItem, StaggerList } from "@/components/Motion";
import { PriorityBadge, StatusBadge, UserAvatar } from "@/components/ui";
import type { DashData, TechState } from "./data";
import { PerfCard, Topbar, TrendCard } from "./Client";
import { DeviceAnimation } from "@/components/device-anim/DeviceAnimation";
import type { DeviceStatus } from "@/components/device-anim/models";

const stateStyle: Record<TechState, [string, string]> = {
  working: ["Đang làm việc", "bg-emerald-50 text-emerald-700 border-emerald-200"],
  moving: ["Đang di chuyển", "bg-amber-50 text-amber-800 border-amber-200"],
  offline: ["Ngoại tuyến", "bg-slate-100 text-slate-600 border-slate-200"],
};
const avatarTones = ["bg-primary", "bg-sky-600", "bg-violet-600", "bg-amber-600", "bg-emerald-600"];

const SeeAll = ({ href }: { href: string }) => (
  <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline shrink-0">Xem tất cả<ArrowRight className="w-4 h-4" /></Link>
);

const addDay = (d: string, k: number) => new Date(Date.parse(`${d}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10);
const dmy = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

export function DashboardView({ data, name, avatar, unread, staff, machine = "running" }: { data: DashData; name: string; avatar?: string | null; unread: number; staff: boolean; machine?: DeviceStatus }) {
  const { hero, queue, schedule, techs } = data;
  const metrics: [string, number, string, LucideIcon, string, string][] = [
    ["Phiếu đang mở", hero.open, `${hero.inProgress} đang sửa`, ClipboardList, "text-primary border-primary/40", "/phieu?trang_thai=mo"],
    ["Quá hạn", hero.overdue, "", AlertTriangle, "text-danger border-danger/40", "/phieu?trang_thai=qua_han"],
    [`Xong T${new Date().toLocaleDateString("en-US", { timeZone: "Asia/Ho_Chi_Minh", month: "numeric" })}`, hero.doneMonth, "", CheckCircle2, "text-emerald-600 border-emerald-500/40", "/phieu?trang_thai=done"],
  ];
  const dayHref = (d: string) => `/?ngay=${d}#lich`;

  return (
    <>
      <Topbar name={name} avatar={avatar} unread={unread} />

      <StaggerList as="div" className="grid grid-cols-1 gap-3 lg:gap-4 md:grid-cols-2 lg:grid-cols-12 [&>*]:min-w-0">
        {/* Hero */}
        <StaggerItem as="div" className="md:col-span-2 lg:col-span-8">
          {/* Máy tính: chỉ số xếp dọc bên trái lấp đầy chiều cao thẻ, tấm kính ở giữa cột phải; điện thoại: kính trên, 3 chỉ số 1 hàng */}
          <section className="card hero-soft relative overflow-hidden p-3.5 lg:p-6 h-full grid lg:grid-cols-[minmax(0,1fr)_minmax(0,54%)] gap-2 lg:gap-6">
            <div className="order-first lg:order-none lg:col-start-2 lg:row-start-1 flex items-center justify-center"><DeviceAnimation modelId="cs-680" status={machine} className="max-w-[420px] lg:max-w-none mx-auto" /></div>
            <div className="relative min-w-0 lg:col-start-1 lg:row-start-1 flex flex-col">
              <h2 className="text-[20px] lg:text-[28px] 2xl:text-[32px] font-bold tracking-tight leading-tight">Hoạt động kỹ thuật</h2>
              <div className="grid grid-cols-3 lg:grid-cols-1 mt-3 lg:mt-4 lg:flex-1 divide-x lg:divide-x-0 lg:divide-y divide-line">
                {metrics.map(([label, n, hint, I, tone, href]) => (
                  <Link key={label} href={href} className="px-2 first:pl-0 lg:px-0 lg:py-3 group min-w-0 lg:flex lg:items-center lg:gap-4">
                    <div className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-3 lg:w-[7.5rem] shrink-0">
                      <span className={`w-10 h-10 2xl:w-11 2xl:h-11 rounded-full border-2 bg-surface/70 flex items-center justify-center shrink-0 ${tone}`}><I className="w-5 h-5" /></span>
                      <span className={`text-[28px] 2xl:text-[34px] font-bold leading-none tabular-nums ${label === "Quá hạn" && n ? "text-danger" : ""}`}><CountUp value={n} /></span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] lg:text-[15px] font-semibold mt-2 lg:mt-0 group-hover:text-primary leading-snug">{label}</p>
                      {hint && <p className="text-xs text-muted leading-snug">{hint}</p>}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
            <Link href="/phieu" className="hidden lg:inline-flex absolute top-5 right-5 items-center gap-1.5 h-9 px-3.5 rounded-xl bg-surface/90 border border-primary-line text-[13px] font-semibold text-primary hover:bg-surface transition">Xem chi tiết<ArrowRight className="w-4 h-4" /></Link>
          </section>
        </StaggerItem>

        {/* Hiệu suất */}
        <StaggerItem as="div" className="lg:col-span-4 md:order-1 lg:order-none"><PerfCard perf={data.perf} /></StaggerItem>

        {/* Phiếu cần xử lý */}
        <StaggerItem as="div" className="md:col-span-2 lg:col-span-8 md:order-3 lg:order-none">
          <section className="card p-3.5 lg:p-5 h-full">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-[17px] font-semibold flex items-center gap-2"><Wrench className="w-5 h-5 text-primary" />Phiếu cần xử lý</h2>
              <SeeAll href="/phieu?trang_thai=mo" />
            </div>
            {queue.length ? (
              <>
                <div className="hidden min-[1400px]:block -mx-2">
                  <table className="w-full text-[13px]">
                    <thead><tr className="bg-soft/70 text-[13px] text-muted">
                      {([["Thiết bị", "min-w-[150px]"], ["Mã phiếu · Thời gian", "whitespace-nowrap"], ["Khoa / Địa điểm", "min-w-[120px]"], ["Trạng thái", "whitespace-nowrap"], ["Mức độ", "whitespace-nowrap"], ["", "w-8"]] as const).map(([h, w], i) => (
                        <th key={i} className={`px-2 py-2.5 text-left font-medium ${w} ${i === 0 ? "rounded-l-xl pl-3" : ""} ${i === 5 ? "rounded-r-xl" : ""}`}>{h}</th>
                      ))}
                    </tr></thead>
                    <tbody className="divide-y divide-line">
                      {queue.map((t) => (
                        <tr key={t.id} className="group hover:bg-soft/60 transition-colors relative">
                          <td className="px-2 pl-3 py-3"><Link href={`/phieu/${t.id}`} className="block font-medium leading-snug after:absolute after:inset-0">{t.title}</Link>{t.device !== t.title && <p className="text-muted mt-0.5">{t.device}</p>}</td>
                          <td className="px-2 py-3 whitespace-nowrap"><p className="font-mono text-xs text-muted">{t.code}</p><p className="text-muted mt-0.5">{t.ago}</p></td>
                          <td className="px-2 py-3 text-[13px] leading-snug"><p>{t.place}</p><p className="text-muted">{t.customer}</p></td>
                          <td className="px-2 py-3 whitespace-nowrap"><StatusBadge s={t.status} /></td>
                          <td className="px-2 py-3 whitespace-nowrap"><PriorityBadge p={t.priority} /></td>
                          <td className="px-2 py-3 text-subtle"><ChevronRight className="w-4 h-4 group-hover:text-primary group-hover:translate-x-0.5 transition" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="min-[1400px]:hidden grid gap-2.5 md:grid-cols-2 lg:grid-cols-1">
                  {queue.map((t) => (
                    <li key={t.id}>
                      <Link href={`/phieu/${t.id}`} className="flex gap-3 p-3 rounded-2xl border border-line hover:bg-soft/60 transition h-full">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium leading-snug">{t.title}</p>
                          <p className="text-[13px] text-muted mt-0.5"><span className="font-mono">{t.code}</span> · {t.ago}{t.device !== t.title && ` · ${t.device}`}</p>
                          <p className="text-[13px] mt-0.5 leading-snug">{t.place}{t.customer && <span className="text-muted"> · {t.customer}</span>}</p>
                          <div className="flex flex-wrap gap-1.5 mt-2"><StatusBadge s={t.status} /><PriorityBadge p={t.priority} /></div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-subtle self-center shrink-0" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : <p className="text-sm text-muted py-6 text-center">Không có phiếu đang mở.</p>}
          </section>
        </StaggerItem>

        {/* Lịch công việc */}
        <StaggerItem as="div" className="lg:col-span-4 md:order-2 lg:order-none">
          <section id="lich" className="card p-3.5 lg:p-5 h-full scroll-mt-20">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-[17px] font-semibold flex items-center gap-2 whitespace-nowrap"><CalendarDays className="w-5 h-5 text-primary" />Lịch công việc</h2>
              <div className="flex items-center rounded-xl border border-line bg-surface">
                <Link href={dayHref(addDay(schedule.day, -1))} scroll={false} className="w-8 h-8 flex items-center justify-center text-muted hover:text-primary" aria-label="Ngày trước"><ChevronLeft className="w-4 h-4" /></Link>
                <Link href="/#lich" scroll={false} className="text-[13px] font-medium whitespace-nowrap px-1">{schedule.today ? `Hôm nay, ${dmy(schedule.day).slice(0, 5)}` : dmy(schedule.day)}</Link>
                <Link href={dayHref(addDay(schedule.day, 1))} scroll={false} className="w-8 h-8 flex items-center justify-center text-muted hover:text-primary" aria-label="Ngày sau"><ChevronRight className="w-4 h-4" /></Link>
              </div>
            </div>
            {schedule.items.length ? (
              <ol className="relative">
                {schedule.items.map((x, i) => (
                  <li key={x.id} className="relative grid grid-cols-[20px_48px_1fr] gap-2 pb-3 last:pb-0">
                    {i < schedule.items.length - 1 && <span className="absolute left-[9px] top-5 bottom-0 w-px bg-line-strong" aria-hidden />}
                    <span className={`relative mt-1.5 w-[11px] h-[11px] rounded-full ml-1 ${x.live ? "bg-primary ring-4 ring-primary/20" : "bg-line-strong"}`} />
                    <span className={`font-mono text-[13px] pt-0.5 ${x.live ? "text-primary font-semibold" : "text-muted"}`}>{x.time}</span>
                    <div className={`min-w-0 flex items-start gap-1 rounded-xl ${x.live ? "bg-primary-soft/70 p-2.5 -mt-1" : ""}`}>
                      <Link href={`/phieu/${x.id}`} className="min-w-0 flex-1 hover:text-primary">
                        <p className="font-semibold leading-snug">{x.title}</p>
                        <p className="text-[13px] text-muted">{x.tech}</p>
                        <p className="text-[13px] text-muted flex items-start gap-1 mt-0.5"><MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" />{x.place}</p>
                      </Link>
                      <MoreMenu label="Tùy chọn lịch">
                        <Link href={`/phieu/${x.id}`} className="btn-outline w-full">Mở phiếu</Link>
                        <Link href={`/lich?kieu=tuan&ngay=${schedule.day}`} className="btn-outline w-full">Xem trên lịch tuần</Link>
                      </MoreMenu>
                    </div>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-muted py-6 text-center">Không có lịch hẹn.</p>}
          </section>
        </StaggerItem>

        {/* Xu hướng */}
        <StaggerItem as="div" className={`md:order-4 lg:order-none ${techs ? "lg:col-span-8" : "md:col-span-2 lg:col-span-12"}`}><TrendCard trend={data.trend} /></StaggerItem>

        {/* Trạng thái KTV (chỉ quản lý/admin) */}
        {techs && staff && (
          <StaggerItem as="div" className="lg:col-span-4 md:order-5 lg:order-none">
            <section className="card p-3.5 lg:p-5 h-full">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-[17px] font-semibold flex items-center gap-2"><Users className="w-5 h-5 text-primary" />Trạng thái kỹ thuật viên</h2>
                <SeeAll href="/ky-thuat-vien" />
              </div>
              {techs.length ? (
                <ul className="divide-y divide-line">
                  {techs.map((p, i) => (
                    <li key={p.id} className="grid grid-cols-[36px_1fr_auto] items-center gap-3 py-2.5">
                      <UserAvatar name={p.name} path={p.avatar} className={`text-white ${avatarTones[i % avatarTones.length]}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-snug">{p.name}</p>
                        <p className="text-xs text-muted leading-snug">{p.place}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className={`inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-full border text-xs font-semibold before:w-1.5 before:h-1.5 before:rounded-full before:bg-current ${stateStyle[p.state][1]}`}>{stateStyle[p.state][0]}</span>
                        <span className="text-xs text-muted whitespace-nowrap">{p.count} phiếu</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted py-6 text-center">Chưa có kỹ thuật viên.</p>}
            </section>
          </StaggerItem>
        )}
      </StaggerList>
    </>
  );
}
