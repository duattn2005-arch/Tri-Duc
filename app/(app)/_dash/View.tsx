import Link from "next/link";
import { AlertTriangle, CalendarCheck, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, MapPin, Plus, Trophy, Wrench } from "lucide-react";
import { StaggerItem, StaggerList } from "@/components/Motion";
import { Empty, UserAvatar } from "@/components/ui";
import { statusDot } from "@/lib/types";
import { addDay, type DashData } from "./data";
import { KpiCard, PerfCard, QueueCard, Topbar } from "./Client";

const dmy = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const weekday = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const medal = ["text-amber-500", "text-slate-400", "text-orange-600"];

// Đường nhịp tim (ECG) lặp lại, chạy chậm sau nền hero
const beat = "h40 l6 -6 l5 6 h10 l4 10 l7 -52 l7 60 l5 -18 h10 l8 -8 l8 8 h30";
const ecg = `M0 70 ${Array(8).fill(beat).join(" ")}`;

// Minh họa isometric: máy xét nghiệm trên bàn + kỹ thuật viên, lơ lửng nhẹ
function IsoArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 190" className={className} role="img" aria-label="Kỹ thuật viên đang bảo trì thiết bị y tế">
      <ellipse cx="122" cy="172" rx="88" ry="12" fill="#000" opacity="0.14" />
      <g className="animate-float">
        {/* Bệ */}
        <path d="M40 120 L120 80 L200 120 L120 160 Z" fill="#fff" fillOpacity="0.16" stroke="#fff" strokeOpacity="0.35" />
        <path d="M40 120 L120 160 L120 168 L40 128 Z" fill="#fff" fillOpacity="0.1" />
        <path d="M200 120 L120 160 L120 168 L200 128 Z" fill="#fff" fillOpacity="0.06" />
        {/* Thân máy */}
        <path d="M70 108 L120 83 L170 108 L170 70 L120 45 L70 70 Z" fill="#fff" fillOpacity="0.92" />
        <path d="M70 70 L120 95 L120 133 L70 108 Z" fill="#d6f3f6" />
        <path d="M170 70 L120 95 L120 133 L170 108 Z" fill="#a9e4ec" />
        <path d="M70 70 L120 45 L170 70 L120 95 Z" fill="#f2fdfe" />
        {/* Màn hình + nhịp tim */}
        <path d="M128 98 L162 81 L162 99 L128 116 Z" fill="#0b3b45" />
        <path d="M131 108 l6 -3 l2 -6 l3 9 l2 -4 l5 -2 l3 -1 l7 -4" fill="none" stroke="#5eead4" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        {/* Khay mẫu */}
        <ellipse cx="104" cy="66" rx="16" ry="8" fill="#0e7c86" fillOpacity="0.25" />
        {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={104 + 10 * Math.cos(i * 1.05)} cy={66 + 5 * Math.sin(i * 1.05)} r="2" fill={i % 3 ? "#0891b2" : "#e31e24"} />)}
        <rect x="80" y="86" width="8" height="14" rx="2" transform="skewY(26)" fill="#0e7c86" opacity="0.5" />
        {/* Chữ thập y tế */}
        <path d="M142 58 h6 v-6 h4 v6 h6 v4 h-6 v6 h-4 v-6 h-6 Z" fill="#e31e24" transform="translate(-2 2)" />
      </g>
      {/* Kỹ thuật viên */}
      <g className="animate-float" style={{ animationDelay: "-1.6s" }}>
        <circle cx="200" cy="74" r="10" fill="#ffe0c7" />
        <path d="M190 72 q10 -14 20 0 q-2 -10 -10 -10 q-8 0 -10 10 Z" fill="#1e293b" />
        <path d="M185 128 q0 -36 15 -40 q15 4 15 40 Z" fill="#fff" />
        <path d="M200 88 l-4 12 l4 4 l4 -4 Z" fill="#0e7c86" />
        <path d="M187 100 q-14 6 -22 14" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" />
        <path d="M160 112 l10 6" stroke="#fde68a" strokeWidth="4" strokeLinecap="round" />
        <rect x="190" y="128" width="7" height="22" rx="3" fill="#1e3a5f" />
        <rect x="203" y="128" width="7" height="22" rx="3" fill="#1e3a5f" />
      </g>
    </svg>
  );
}

export function DashboardView({ data, name, avatar, unread, staff }: { data: DashData; name: string; avatar?: string | null; unread: number; staff: boolean }) {
  const { hero, queue, schedule, perf } = data;
  const dayHref = (d: string) => `/?ngay=${d}#lich`;
  const maxTop = Math.max(1, ...(perf.top ?? []).map((t) => t.done));

  return (
    <>
      <Topbar name={name} avatar={avatar} unread={unread} summary={data.summary} />

      <StaggerList as="div" className="grid grid-cols-1 gap-4 lg:gap-5 md:grid-cols-2 lg:grid-cols-12 [&>*]:min-w-0">
        {/* Hero: Hoạt động kỹ thuật */}
        <StaggerItem as="div" className="md:col-span-2 lg:col-span-12">
          <section className="relative overflow-hidden rounded-[24px] bg-hero text-white p-4 sm:p-5 lg:p-7 shadow-[0_24px_48px_-24px_rgba(8,90,110,0.65)]">
            <svg className="absolute inset-x-0 top-1/2 -translate-y-1/2 w-[200%] h-[140px] pointer-events-none" viewBox="0 0 1200 140" preserveAspectRatio="none" aria-hidden>
              <path d={ecg} fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="2" strokeLinejoin="round" strokeDasharray="1200" className="animate-ecg" />
            </svg>
            <span className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-cyan-300/20 blur-3xl pointer-events-none" aria-hidden />
            <span className="absolute -bottom-28 left-1/3 w-80 h-80 rounded-full bg-blue-400/20 blur-3xl pointer-events-none" aria-hidden />
            <div className="relative flex items-start justify-between gap-4">
              <div className="min-w-0 max-w-xl">
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-white/80"><span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse-dot text-emerald-300" />Trực tiếp</p>
                <h2 className="text-[22px] sm:text-[26px] lg:text-[32px] font-bold tracking-tight leading-tight mt-1">Hoạt động kỹ thuật</h2>
                <p className="hidden sm:block text-sm text-white/85 mt-1 max-w-md">Theo dõi phiếu sửa chữa theo thời gian thực. Bấm vào từng chỉ số để xem danh sách phiếu tương ứng.</p>
              </div>
              <IsoArt className="w-[96px] sm:w-[150px] lg:w-[190px] -mt-1 -mr-1 -mb-3 lg:-mt-3 lg:-mb-10 shrink-0" />
            </div>
            <div className="relative grid grid-cols-2 lg:grid-cols-4 gap-2.5 lg:gap-4 mt-3 sm:mt-4 lg:mt-2">
              <KpiCard label="Phiếu đang mở" kpi={hero.open} icon={<ClipboardList />} href="/phieu?trang_thai=mo" goodUp={false} />
              <KpiCard label="Đang sửa" kpi={hero.inProgress} icon={<Wrench />} href="/phieu?trang_thai=in_progress" goodUp={null} />
              <KpiCard label="Quá hạn" kpi={hero.overdue} icon={<AlertTriangle />} href="/phieu?trang_thai=qua_han" goodUp={false} alert />
              <KpiCard label="Hoàn thành tháng" kpi={hero.done} icon={<CheckCircle2 />} href="/phieu?trang_thai=done" goodUp />
            </div>
          </section>
        </StaggerItem>

        {/* Hiệu suất tháng */}
        <StaggerItem as="div" className={`order-4 lg:order-none md:col-span-2 ${perf.top ? "lg:col-span-8" : "lg:col-span-12"}`}><PerfCard perf={perf} /></StaggerItem>

        {/* Top kỹ thuật viên tháng (quản lý/admin) */}
        {perf.top && staff && (
          <StaggerItem as="div" className="order-3 lg:order-none lg:col-span-4">
            <section className="card p-4 lg:p-5 h-full">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-[17px] font-semibold flex items-center gap-2.5"><span className="icon-tile w-8 h-8 text-amber-500"><Trophy className="w-[18px] h-[18px]" /></span>Top kỹ thuật viên tháng</h2>
                <Link href="/ky-thuat-vien" className="text-[13px] font-semibold text-primary hover:underline shrink-0">Xem tất cả</Link>
              </div>
              {perf.top.length ? (
                <ol className="space-y-3.5">
                  {perf.top.map((p, i) => (
                    <li key={p.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
                      <span className="relative">
                        <span className={`inline-flex rounded-full p-[2px] ${i === 0 ? "bg-grad" : "bg-line"}`}><UserAvatar name={p.name} path={p.avatar} size={38} className="bg-primary text-white ring-2 ring-surface" /></span>
                        {i < 3 && <span className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-surface shadow flex items-center justify-center ${medal[i]}`} title={`Hạng ${i + 1}`}><Trophy className="w-3 h-3" /></span>}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-snug">{p.name}</p>
                        <div className="mt-1.5 h-2 rounded-full bg-soft overflow-hidden"><div className="h-full rounded-full bg-grad origin-left animate-[page-in_0.6s_ease_both]" style={{ width: `${Math.max(8, (p.done / maxTop) * 100)}%` }} /></div>
                      </div>
                      <span className="text-right"><b className="text-base tabular-nums">{p.done}</b><span className="block text-xs text-muted">phiếu</span></span>
                    </li>
                  ))}
                </ol>
              ) : <Empty bare icon={Trophy}>Chưa có phiếu hoàn thành trong tháng này.</Empty>}
            </section>
          </StaggerItem>
        )}

        {/* Phiếu cần xử lý */}
        <StaggerItem as="div" className="order-1 lg:order-none md:col-span-2 lg:col-span-8">
          <QueueCard queue={queue} icon={<span className="icon-tile w-8 h-8 text-primary"><Wrench className="w-[18px] h-[18px]" /></span>} />
        </StaggerItem>

        {/* Lịch công việc */}
        <StaggerItem as="div" className={`order-2 lg:order-none lg:col-span-4 ${perf.top && staff ? "" : "md:col-span-2"}`}>
          <section id="lich" className="card p-4 lg:p-5 h-full scroll-mt-20">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-[17px] font-semibold flex items-center gap-2.5 whitespace-nowrap"><span className="icon-tile w-8 h-8 text-primary"><CalendarDays className="w-[18px] h-[18px]" /></span>Lịch công việc</h2>
              <div className="flex items-center gap-1">
                <Link href={dayHref(addDay(schedule.day, -7))} scroll={false} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-primary hover:bg-soft" aria-label="Tuần trước"><ChevronLeft className="w-4 h-4" /></Link>
                {!schedule.today && <Link href="/#lich" scroll={false} className="h-8 px-2 rounded-lg text-[13px] font-semibold text-primary hover:bg-primary-soft flex items-center">Hôm nay</Link>}
                <Link href={dayHref(addDay(schedule.day, 7))} scroll={false} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-primary hover:bg-soft" aria-label="Tuần sau"><ChevronRight className="w-4 h-4" /></Link>
              </div>
            </div>
            {/* Dải 7 ngày */}
            <div className="grid grid-cols-7 gap-1 mb-4">
              {schedule.week.map(({ d, n }, i) => {
                const sel = d === schedule.day;
                const isToday = d === schedule.todayKey;
                return (
                  <Link key={d} href={dayHref(d)} scroll={false} aria-current={sel ? "date" : undefined} aria-label={`${weekday[i]} ${dmy(d)}${n ? `, ${n} lịch hẹn` : ""}`}
                    className={`relative flex flex-col items-center gap-0.5 py-2 rounded-2xl text-center transition active:scale-95 ${sel ? "bg-grad text-white shadow-[var(--glow)]" : "hover:bg-soft"} ${isToday && !sel ? "ring-1 ring-primary-line" : ""}`}>
                    <span className={`text-[11px] font-semibold ${sel ? "text-white/85" : "text-muted"}`}>{weekday[i]}</span>
                    <span className="text-[15px] font-bold tabular-nums leading-tight">{+d.slice(8)}</span>
                    <span className={`w-1.5 h-1.5 rounded-full ${n ? (sel ? "bg-white" : "bg-primary") : "bg-transparent"}`} />
                  </Link>
                );
              })}
            </div>
            <p className="text-xs font-semibold text-muted mb-2">{schedule.today ? "Hôm nay" : dmy(schedule.day)} · {schedule.items.length} lịch hẹn</p>
            {schedule.items.length ? (
              <ol className="relative">
                {schedule.items.map((x, i) => (
                  <li key={x.id} className="relative grid grid-cols-[44px_16px_1fr] gap-2 pb-3 last:pb-0">
                    <span className={`font-mono text-[13px] pt-2.5 text-right ${x.live ? "text-primary font-semibold" : "text-muted"}`}>{x.time}</span>
                    <span className="relative flex justify-center">
                      {i < schedule.items.length - 1 && <span className="absolute top-5 -bottom-3 w-px bg-line-strong" aria-hidden />}
                      <span className={`relative mt-3.5 w-2.5 h-2.5 rounded-full ring-4 ring-surface ${statusDot[x.status]} ${x.live ? "animate-pulse-dot text-primary" : ""}`} />
                    </span>
                    <Link href={`/phieu/${x.id}`} className={`min-w-0 rounded-2xl border p-2.5 transition hover:border-primary-line hover:bg-surface ${x.live ? "border-primary-line bg-primary-soft/50" : "border-line bg-surface/50"}`}>
                      <p className="font-semibold leading-snug text-sm">{x.title}</p>
                      <p className="text-[13px] text-muted mt-0.5">{x.tech}{x.live && <span className="ml-1.5 text-primary font-semibold">· Đang diễn ra</span>}</p>
                      {x.place && <p className="text-[13px] text-muted flex items-start gap-1 mt-0.5"><MapPin className="w-3.5 h-3.5 mt-[3px] shrink-0 text-subtle" />{x.place}</p>}
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty bare icon={CalendarCheck} action={staff && <Link href={`/lich?kieu=tuan&ngay=${schedule.day}`} className="btn-primary"><Plus className="w-4 h-4" />Tạo lịch</Link>}>
                <p className="font-semibold text-fg">{schedule.today ? "Hôm nay rảnh rang 🎉" : "Ngày này chưa có lịch hẹn"}</p>
                <p className="mt-0.5">Không có lịch hẹn nào được xếp.</p>
              </Empty>
            )}
          </section>
        </StaggerItem>
      </StaggerList>
    </>
  );
}
