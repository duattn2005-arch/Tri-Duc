"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Empty } from "@/components/ui";
import { fmtShortVND, fmtVND } from "@/lib/sales";

type M = { label: string; in: number; out: number };

function Tip({ active, payload, label, names }: { active?: boolean; payload?: { payload: M }[]; label?: string; names: [string, string] }) {
  if (!active || !payload?.length) return null;
  const m = payload[0].payload;
  return (
    <div className="rounded-xl bg-surface border border-line shadow-lg px-3 py-2 text-xs space-y-0.5">
      <p className="font-semibold">{label}</p>
      <p>{names[0]}: <b className="tabular-nums">{fmtVND(m.in)}</b></p>
      <p>{names[1]}: <b className="tabular-nums">{fmtVND(m.out)}</b></p>
    </div>
  );
}

// Giá trị nhập - xuất theo tháng (names: đổi tên 2 cột, vd. Thu/Chi)
export function InOutChart({ months, empty = "Chưa có phiếu kho trong 12 tháng gần đây", names = ["Nhập kho", "Xuất kho"] }: { months: M[]; empty?: string; names?: [string, string] }) {
  if (months.every((m) => !m.in && !m.out)) return <Empty bare>{empty}</Empty>;
  return (
    <>
      <div className="flex gap-4 text-xs text-muted mb-2">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#0891b2]" />{names[0]}</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#f97316]" />{names[1]}</span>
      </div>
      <div className="h-[230px] -ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={months} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--c-line)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--c-subtle)" }} />
            <YAxis tickLine={false} axisLine={false} width={52} tickFormatter={fmtShortVND} tick={{ fontSize: 12, fill: "var(--c-subtle)" }} />
            <Tooltip content={<Tip names={names} />} cursor={{ fill: "var(--c-soft)" }} />
            <Bar dataKey="in" name={names[0]} fill="#0891b2" radius={[5, 5, 0, 0]} maxBarSize={22} />
            <Bar dataKey="out" name={names[1]} fill="#f97316" radius={[5, 5, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

// Xếp hạng thanh ngang (top N): nhãn + giá trị, thanh gradient theo tỉ lệ so với mục lớn nhất
export function BarList({ data, count, empty = "Chưa có dữ liệu" }: { data: { label: string; value: number; sub?: string }[]; count?: boolean; empty?: string }) {
  const max = Math.max(0, ...data.map((d) => d.value));
  if (!max) return <Empty bare>{empty}</Empty>;
  return (
    <ol className="space-y-3">
      {data.map((d, i) => (
        <li key={d.label} className="flex items-center gap-3 text-sm">
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${i < 3 ? "bg-gradient-to-br from-sky-500 to-indigo-500 text-white" : "bg-soft text-muted"}`}>{i + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium">{d.label}</span>
              <b className="tabular-nums whitespace-nowrap">{count ? d.value.toLocaleString("vi-VN") : fmtShortVND(d.value)}</b>
            </div>
            <div className="mt-1 h-2 rounded-full bg-soft overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500" style={{ width: `${Math.max((d.value / max) * 100, 3)}%` }} /></div>
            {d.sub && <p className="mt-0.5 text-xs text-muted">{d.sub}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

const colors = ["#0891b2", "#10b981", "#8b5cf6", "#f59e0b", "#f43f5e", "#0ea5e9", "#64748b"];

// Giá trị tồn theo nhóm hàng
// count = số lượng (không phải tiền); caption = chữ dưới số ở giữa vòng
export function GroupDonut({ groups, caption = "giá trị tồn", count, empty = "Kho chưa có hàng" }: { groups: { label: string; value: number; color?: string }[]; caption?: string; count?: boolean; empty?: string }) {
  const total = groups.reduce((s, g) => s + g.value, 0);
  const show = (n: number) => (count ? n.toLocaleString("vi-VN") : fmtShortVND(n));
  if (!total) return <Empty bare>{empty}</Empty>;
  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative w-[140px] h-[140px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={groups.filter((g) => g.value)} dataKey="value" nameKey="label" innerRadius={48} outerRadius={68} paddingAngle={2} stroke="none" startAngle={90} endAngle={-270}>
              {groups.filter((g) => g.value).map((g) => <Cell key={g.label} fill={g.color ?? colors[groups.indexOf(g) % colors.length]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-lg font-bold leading-none tabular-nums">{show(total)}</span>
          <span className="text-xs text-muted mt-1">{caption}</span>
        </div>
      </div>
      <ul className="flex-1 w-full space-y-2.5">
        {groups.map((g, i) => (
          <li key={g.label} className="flex items-center gap-2 text-sm">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: g.color ?? colors[i % colors.length] }} />
            <span className="flex-1 text-muted">{g.label}</span>
            <b className="tabular-nums">{show(g.value)}</b>
            <span className="w-10 text-right text-xs text-subtle tabular-nums">{Math.round((g.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
