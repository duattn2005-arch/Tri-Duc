import Link from "next/link";
import { Activity, AlertTriangle, ArrowRight, CalendarClock, CalendarDays, CheckCircle2, ClipboardList, Clock, MonitorCheck, Wrench } from "lucide-react";
import { Empty, UserAvatar } from "@/components/ui";
import type { Product } from "@/lib/catalog";
import { statusDot } from "@/lib/types";
import type { DashData } from "./data";
import { DeviceDonut, KpiCard, RecentTable, Topbar, TrendChart } from "./Client";

const dm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

// Thẻ có tiêu đề + liên kết "Xem tất cả"
function Panel({ title, href, link = "Xem tất cả", className = "", children }: { title: string; href?: string; link?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`card p-4 lg:p-5 flex flex-col min-w-0 ${className}`}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-base font-bold">{title}</h2>
        {href && <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline shrink-0">{link}<ArrowRight className="w-3.5 h-3.5" /></Link>}
      </div>
      {children}
    </section>
  );
}

const techState = {
  repair: ["Đang sửa", "bg-violet-500", "text-violet-700"],
  busy: ["Có lịch hôm nay", "bg-blue-500", "text-blue-700"],
  free: ["Sẵn sàng", "bg-emerald-500", "text-emerald-700"],
} as const;

export function DashboardView({ data, staff, products }: { data: DashData; staff: boolean; products: Product[] }) {
  const { kpi } = data;
  const techs = data.techs && (
    <Panel title="Hoạt động kỹ thuật viên" href="/ky-thuat-vien">
      {!data.techs.length ? <Empty bare>Chưa có kỹ thuật viên</Empty> : (
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(88px,1fr))] gap-2">
          {data.techs.slice(0, 4).map((t) => {
            const [label, dot, text] = techState[t.state];
            return (
              <li key={t.id} className="rounded-xl border border-line px-1.5 py-2.5 flex flex-col items-center text-center">
                <span className="relative"><UserAvatar name={t.name} path={t.avatar} size={42} /><span className={`absolute right-0 bottom-0 w-3.5 h-3.5 rounded-full ring-2 ring-surface ${dot}`} /></span>
                <span className="text-[13px] font-semibold leading-snug mt-2">{t.name}</span>
                <span className={`text-xs font-medium ${text}`}>{label}</span>
                <span className="text-xs text-subtle mt-0.5 tabular-nums">{t.open} mở · {t.done} xong</span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );

  const today = (
    <Panel title="Lịch hẹn hôm nay" href="/phieu" link="Xem phiếu">
      {!data.today.length ? <Empty bare icon={CalendarDays}>Hôm nay chưa có lịch hẹn</Empty> : (
        <ol className="relative space-y-3 before:absolute before:left-[52px] before:top-2 before:bottom-2 before:w-px before:bg-line">
          {data.today.map((x) => (
            <li key={x.id}>
              <Link href={`/phieu/${x.id}`} className="flex gap-3 group">
                <span className="w-10 pt-0.5 text-xs font-semibold tabular-nums text-muted">{x.time}</span>
                <span className={`relative z-10 mt-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-surface shrink-0 ${statusDot[x.status]} ${x.live ? "animate-pulse-dot" : ""}`} />
                <span className="min-w-0 flex-1 rounded-xl p-2 -m-2 group-hover:bg-soft transition">
                  <span className="block text-sm font-semibold leading-snug">{x.title}</span>
                  <span className="block text-xs text-muted">{[x.tech, x.place].filter(Boolean).join(" · ")}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );

  return (
    <div className="animate-page-in max-w-[1600px] mx-auto">
      <Topbar summary={data.summary} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        {/* Trái: 4 KPI + tình trạng thiết bị + bảo trì; phải: hiệu suất theo tháng + thiết bị cần chú ý */}
        <div className="lg:col-span-8 flex flex-col gap-4 lg:gap-5 min-w-0">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            <KpiCard label="Phiếu đang mở" kpi={kpi.open} icon={<ClipboardList />} tone="bg-primary-soft text-primary" href="/phieu?trang_thai=mo" goodUp={false} />
            <KpiCard label="Quá hạn" kpi={kpi.overdue} icon={<AlertTriangle />} tone="bg-danger-soft text-danger" href="/phieu?trang_thai=qua_han" goodUp={false} alert />
            <KpiCard label={`Hoàn thành T${kpi.month}`} kpi={kpi.done} icon={<CheckCircle2 />} tone="bg-emerald-50 text-emerald-700" href="/phieu?trang_thai=done" goodUp />
            <KpiCard label="Thiết bị đang hoạt động" kpi={kpi.devicesOk} icon={<MonitorCheck />} tone="bg-medical/10 text-medical" href="/thiet-bi" goodUp />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">
            <Panel title="Thiết bị theo tình trạng" href="/thiet-bi" link="Xem chi tiết">
              <DeviceDonut devices={data.devices} />
            </Panel>
            <Panel title="Bảo trì sắp đến hạn" href={staff ? "/bao-tri" : undefined}>
              {!data.plans.length ? <Empty bare icon={CalendarClock}>Chưa có kế hoạch bảo trì</Empty> : (
                <ul className="divide-y divide-line -my-1">
                  {data.plans.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-2.5">
                      <span className={`w-11 shrink-0 rounded-lg text-center py-1 text-xs font-bold tabular-nums ${p.days < 0 ? "bg-danger-soft text-danger" : p.days <= 7 ? "bg-amber-50 text-amber-800" : "bg-soft text-muted"}`}>{dm(p.due)}</span>
                      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-snug">{p.title}</span>{p.place && <span className="block text-xs text-muted">{p.place}</span>}</span>
                      <span className={`text-xs font-semibold whitespace-nowrap ${p.days < 0 ? "text-danger" : p.days <= 7 ? "text-amber-700" : "text-muted"}`}>{p.days < 0 ? `Trễ ${-p.days} ngày` : p.days === 0 ? "Hôm nay" : `Còn ${p.days} ngày`}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
          {today}
        </div>
        <div className="lg:col-span-4 flex flex-col gap-4 lg:gap-5 min-w-0">
          {techs}
          <Panel title="Hiệu suất sửa chữa theo tháng" href="/phieu" link="Chi tiết">
            <TrendChart months={data.months} />
          </Panel>
          <Panel title="Thiết bị cần chú ý" href="/thiet-bi">
            {!data.attention.length ? <Empty bare icon={Activity}>Không có thiết bị cần chú ý</Empty> : (
              <ul className="divide-y divide-line -my-1">
                {data.attention.map((d) => (
                  <li key={d.id}>
                    <Link href={`/thiet-bi/${d.id}`} className="flex items-center gap-3 py-2.5 group">
                      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${d.tone === "danger" ? "bg-danger-soft text-danger" : d.tone === "warning" ? "bg-amber-50 text-amber-700" : "bg-primary-soft text-primary"}`}>
                        {d.tone === "danger" ? <AlertTriangle className="w-[18px] h-[18px]" /> : d.tone === "warning" ? <Wrench className="w-[18px] h-[18px]" /> : <Clock className="w-[18px] h-[18px]" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-snug group-hover:text-primary transition">{d.name}</span>
                        <span className="block text-xs text-muted">{d.reason}{d.place && ` · ${d.place}`}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="lg:col-span-12"><RecentTable rows={data.rows} products={products} staff={staff} /></div>
      </div>
    </div>
  );
}
