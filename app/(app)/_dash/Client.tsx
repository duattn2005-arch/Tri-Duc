"use client";

import Link from "@/components/Link";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { CountUp } from "@/components/CountUp";
import type { DashData, Kpi } from "./data";

const tz = "Asia/Ho_Chi_Minh";

// Tiêu đề: ngày + việc cần chú ý (quá hạn, khẩn, lịch hôm nay)
export function Topbar({ summary, staff = false }: { summary: DashData["summary"]; staff?: boolean }) {
  const date = new Date().toLocaleDateString("vi-VN", { timeZone: tz, weekday: "long", day: "numeric", month: "numeric", year: "numeric" });
  const parts = [
    summary.overdue > 0 && <b key="o" className="text-danger font-semibold">{summary.overdue} phiếu quá hạn</b>,
    summary.urgent > 0 && <b key="u" className="text-danger font-semibold">{summary.urgent} phiếu khẩn cấp</b>,
    summary.today > 0 && <b key="t" className="text-fg font-semibold">{summary.today} lịch hẹn hôm nay</b>,
  ].filter(Boolean);
  return (
    <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-4">
      <h1 className="text-xl lg:text-2xl font-bold tracking-tight">Tổng quan</h1>
      <p className="text-sm text-muted" suppressHydrationWarning>
        <span className="first-letter:uppercase inline-block">{date}</span>
        {parts.length > 0 && <> · {parts.map((p, i) => <span key={i}>{i ? ", " : ""}{p}</span>)}</>}
      </p>
      {staff && <Link href="/phieu?tao=1" className="btn-primary ml-auto self-center"><Plus className="w-4 h-4" />Tạo phiếu mới</Link>}
    </header>
  );
}

// Thẻ KPI: ô icon màu, số lớn, chênh lệch có mũi tên; bấm để mở danh sách liên quan
export function KpiCard({ label, kpi, icon, tone, href, goodUp, alert = false }: { label: string; kpi: Kpi; icon: React.ReactNode; tone: string; href: string; goodUp: boolean | null; alert?: boolean }) {
  const d = kpi.delta;
  const dTone = !d || goodUp == null ? "text-muted" : (d > 0) === goodUp ? "text-emerald-700" : "text-danger";
  return (
    <Link href={href} className="group card card-hover relative flex flex-col p-3.5 sm:p-4 min-w-0">
      <div className="flex items-center gap-2.5 pr-4">
        <span className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5 ${tone}`}>{icon}</span>
        <p className="text-[13px] font-semibold text-fg leading-snug">{label}</p>
      </div>
      <div className="min-w-0 mt-3">
        <p className="flex items-baseline gap-2">
          <span className={`text-[30px] font-bold leading-none tracking-tight ${alert && kpi.n > 0 ? "text-danger" : ""}`}><CountUp value={kpi.n} ms={800} /></span>
          {d != null && d !== 0 && (
            <span className={`inline-flex items-center text-xs font-semibold tabular-nums ${dTone}`}>
              {d > 0 ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}{Math.abs(d)}
            </span>
          )}
        </p>
        <p className="text-xs text-muted mt-1.5 leading-snug">{d === 0 ? `Không đổi ${kpi.sub}` : kpi.sub}</p>
      </div>
    </Link>
  );
}
