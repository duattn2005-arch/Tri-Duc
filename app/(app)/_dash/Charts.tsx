"use client";

// Biểu đồ trang Tổng quan (kiểu bảng báo cáo: tiêu đề nhỏ in hoa, mỗi ô 1 biểu đồ, ít chữ)
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Empty, UserAvatar } from "@/components/ui";
import { priorityLabel, statusLabel, type Priority, type TicketStatus } from "@/lib/types";
import { deviceStateLabel, type DashData, type DeviceState } from "./data";

// Màu theo trạng thái (cùng nghĩa với nhãn trong app): xanh dương = phân công, tím = đang sửa, cam = chờ linh kiện, xanh lá = xong
const statusColor: Record<TicketStatus, string> = { new: "#94a3b8", assigned: "#1a73d9", in_progress: "#8b5cf6", waiting_parts: "#f0932b", done: "#28a745", cancelled: "#cbd5e1" };
const priorityColor: Record<Priority, string> = { urgent: "#dc3545", high: "#f0932b", normal: "#1a73d9", low: "#94a3b8" };
const stateColor: Record<DeviceState, string> = { ok: "#28a745", pending: "#1a73d9", repair: "#8b5cf6", parts: "#f0932b" };
const LINE_A = "#1a73d9", LINE_B = "#28a745", BAR = "#1a73d9";
const axis = { fontSize: 11, fill: "var(--c-subtle)" };

// Khung biểu đồ: tiêu đề in hoa màu xanh phía trên thẻ trắng
export function ChartBox({ title, className = "", children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`min-w-0 flex flex-col ${className}`}>
      <h2 className="text-[12px] font-bold uppercase tracking-wide text-primary-strong mb-1.5">{title}</h2>
      <div className="card p-3 flex-1 min-w-0">{children}</div>
    </section>
  );
}

function Tip({ active, payload, label, full }: { active?: boolean; payload?: { name: string; value: number; color?: string; payload?: { fill?: string; name?: string } }[]; label?: string; full?: boolean }) {
  if (!active || !payload?.length) return null;
  if (full) label = payload[0].payload?.name ?? label; // thanh ngang: tên đầy đủ thay tên viết tắt
  return (
    <div className="rounded-md bg-surface border border-line shadow-lg px-2.5 py-1.5 text-xs">
      {label && <p className="font-semibold mb-0.5">{label}</p>}
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color ?? p.payload?.fill }} />{p.name}: <b className="tabular-nums">{p.value}</b>
        </p>
      ))}
    </div>
  );
}

const legendText = (v: string) => <span className="text-xs text-muted">{v}</span>;

// Phiếu mới / hoàn thành theo ngày (60 ngày)
export function DailyLine({ daily }: { daily: DashData["daily"] }) {
  if (daily.every((d) => !d.created && !d.done)) return <Empty bare>Chưa có phiếu trong 60 ngày</Empty>;
  return (
    <div className="h-[230px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={daily} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--c-line)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} interval={9} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axis} />
          <Tooltip content={<Tip />} />
          <Legend verticalAlign="top" height={22} iconType="plainline" formatter={legendText} />
          <Line type="monotone" dataKey="created" name="Phiếu mới" stroke={LINE_A} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          <Line type="monotone" dataKey="done" name="Hoàn thành" stroke={LINE_B} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// Biểu đồ tròn + chú thích bên phải; nhãn % trên lát ≥ 5%
function PieBox({ data, total }: { data: { name: string; n: number; color: string }[]; total: number }) {
  const shown = data.filter((x) => x.n);
  if (!total) return <Empty bare>Chưa có dữ liệu</Empty>;
  return (
    <div className="flex items-center gap-3 h-[230px]">
      <div className="h-full flex-1 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={shown} dataKey="n" nameKey="name" outerRadius="92%" stroke="var(--c-surface)" strokeWidth={2} startAngle={90} endAngle={-270} isAnimationActive={false}
              labelLine={false}
              label={({ cx, cy, midAngle, outerRadius, percent }: { cx: number; cy: number; midAngle: number; outerRadius: number; percent: number }) => {
                if (percent < 0.05) return null;
                const r = outerRadius * 0.62, a = (-midAngle * Math.PI) / 180;
                return <text x={cx + r * Math.cos(a)} y={cy + r * Math.sin(a)} textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700} fill="#fff">{`${(percent * 100).toFixed(1)}%`}</text>;
              }}>
              {shown.map((x) => <Cell key={x.name} fill={x.color} />)}
            </Pie>
            <Tooltip content={<Tip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="shrink-0 space-y-1.5 text-[13px]">
        {data.map((x) => (
          <li key={x.name} className="flex items-center gap-2 whitespace-nowrap">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ background: x.color }} />
            <span className="text-muted">{x.name}</span>
            <b className="ml-auto pl-2 tabular-nums">{x.n}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const StatusPie = ({ data }: { data: DashData["byStatus"] }) =>
  <PieBox total={data.reduce((a, x) => a + x.n, 0)} data={data.map((x) => ({ name: statusLabel[x.k], n: x.n, color: statusColor[x.k] }))} />;
export const PriorityPie = ({ data }: { data: DashData["byPriority"] }) =>
  <PieBox total={data.reduce((a, x) => a + x.n, 0)} data={data.map((x) => ({ name: priorityLabel[x.k], n: x.n, color: priorityColor[x.k] }))} />;
export const DevicePie = ({ devices }: { devices: DashData["devices"] }) =>
  <PieBox total={devices.total} data={devices.by.map((x) => ({ name: deviceStateLabel[x.k], n: x.n, color: stateColor[x.k] }))} />;

// Thanh ngang xếp hạng (khách hàng, thiết bị); "Khác" tô màu nhạt
export function RankBars({ data, unit = "phiếu" }: { data: { name: string; n: number }[]; unit?: string }) {
  // Tên viết tắt BV/PK/TTYT/ĐK cho gọn 1 dòng (tên đủ hiện khi rê chuột); điện thoại cột tên hẹp hơn
  const [narrow, setNarrow] = useState(false);
  useEffect(() => { const q = matchMedia("(max-width: 639px)"); setNarrow(q.matches); const on = () => setNarrow(q.matches); q.addEventListener("change", on); return () => q.removeEventListener("change", on); }, []);
  if (!data.length) return <Empty bare>Chưa có dữ liệu</Empty>;
  const max = narrow ? 22 : 28;
  const short = (n: string) => (n.replace(/^Bệnh viện /i, "BV ").replace(/^Phòng khám /i, "PK ").replace(/^Trung tâm Y tế /i, "TTYT ").replace(/Đa khoa /gi, "ĐK "));
  const rows = data.map((x) => { const n = short(x.name); return { ...x, label: n.length > max ? `${n.slice(0, max - 1)}…` : n }; });
  return (
    <div style={{ height: rows.length * 30 + 24 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 26, bottom: 0, left: 0 }} barCategoryGap={6}>
          <CartesianGrid horizontal={false} stroke="var(--c-line)" />
          <XAxis type="number" allowDecimals={false} domain={[0, "dataMax"]} tickLine={false} axisLine={false} tick={axis} />
          <YAxis type="category" dataKey="label" width={narrow ? 150 : 180} tickLine={false} axisLine={false} tick={{ fontSize: narrow ? 11 : 12, fill: "var(--c-fg)" }} />
          <Tooltip content={<Tip full />} cursor={{ fill: "var(--c-soft)" }} />
          <Bar dataKey="n" name={`Số ${unit}`} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {rows.map((x) => <Cell key={x.name} fill={x.name === "Khác" ? "#f0b429" : BAR} />)}
            <LabelList dataKey="n" position="right" fontSize={11} fill="var(--c-muted)" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Cột 6 tháng: phiếu mới và hoàn thành đặt cạnh nhau
export function MonthBars({ months }: { months: DashData["months"] }) {
  if (months.every((m) => !m.created && !m.done)) return <Empty bare>Chưa có phiếu trong 6 tháng</Empty>;
  return (
    <div className="h-[230px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={months} margin={{ top: 4, right: 8, bottom: 0, left: -18 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--c-line)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axis} />
          <Tooltip content={<Tip />} cursor={{ fill: "var(--c-soft)" }} />
          <Legend verticalAlign="top" height={22} iconType="circle" iconSize={8} formatter={legendText} />
          <Bar dataKey="created" name="Phiếu mới" fill={LINE_A} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
          <Bar dataKey="done" name="Hoàn thành" fill={LINE_B} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Bảng xếp hạng KTV: số phiếu đang mở + thanh hoàn thành trong tháng
export function TechTable({ techs }: { techs: NonNullable<DashData["techs"]> }) {
  if (!techs.length) return <Empty bare>Chưa có kỹ thuật viên</Empty>;
  const max = Math.max(1, ...techs.map((t) => t.done));
  return (
    <div className="max-h-[230px] overflow-y-auto">
      <table className="w-full text-[13px]">
        <thead className="sticky top-0">
          <tr className="text-fg [&>th]:bg-[#fcd34d]">
            <th className="w-8 px-2 py-1.5 text-left font-bold">#</th>
            <th className="px-2 py-1.5 text-left font-bold">Kỹ thuật viên</th>
            <th className="px-2 py-1.5 text-right font-bold">Đang mở</th>
            <th className="px-2 py-1.5 text-left font-bold w-[40%]">Xong tháng này</th>
          </tr>
        </thead>
        <tbody>
          {[...techs].sort((a, b) => b.done - a.done || b.open - a.open).map((t, i) => (
            <tr key={t.id} className="border-b border-line">
              <td className="px-2 py-1.5 text-muted tabular-nums">{i + 1}.</td>
              <td className="px-2 py-1.5"><span className="flex items-center gap-2 whitespace-nowrap"><UserAvatar name={t.name} path={t.avatar} size={22} />{t.name}</span></td>
              <td className="px-2 py-1.5 text-right tabular-nums">{t.open}</td>
              <td className="px-2 py-1.5">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 rounded-sm" style={{ width: `${(t.done / max) * 100}%`, minWidth: t.done ? 4 : 0, background: LINE_B }} />
                  <span className="tabular-nums text-muted">{t.done}</span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
