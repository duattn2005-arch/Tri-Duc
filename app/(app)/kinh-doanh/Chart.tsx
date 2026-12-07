"use client";

import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Empty } from "@/components/ui";
import { fmtShortVND, fmtVND } from "@/lib/sales";

type M = { label: string; count: number; value: number; accepted: number };

function Tip({ active, payload, label }: { active?: boolean; payload?: { payload: M }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  const m = payload[0].payload;
  return (
    <div className="rounded-xl bg-surface border border-line shadow-lg px-3 py-2 text-xs space-y-0.5">
      <p className="font-semibold">{label}</p>
      <p>Số báo giá: <b className="tabular-nums">{m.count}</b></p>
      <p>Giá trị: <b className="tabular-nums">{fmtVND(m.value)}</b></p>
      <p>Được chấp nhận: <b className="tabular-nums">{m.accepted}</b></p>
    </div>
  );
}

// Báo giá theo tháng: cột = giá trị, đường = số báo giá
export function QuoteChart({ months }: { months: M[] }) {
  if (months.every((m) => !m.count)) return <Empty bare>Chưa có báo giá trong 6 tháng gần đây</Empty>;
  return (
    <div className="h-[230px] -ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={months} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--c-line)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--c-subtle)" }} />
          <YAxis yAxisId="v" tickLine={false} axisLine={false} width={52} tickFormatter={fmtShortVND} tick={{ fontSize: 12, fill: "var(--c-subtle)" }} />
          <YAxis yAxisId="c" orientation="right" allowDecimals={false} tickLine={false} axisLine={false} width={28} tick={{ fontSize: 12, fill: "var(--c-subtle)" }} />
          <Tooltip content={<Tip />} cursor={{ fill: "var(--c-soft)" }} />
          <Bar yAxisId="v" dataKey="value" name="Giá trị" fill="#1a73d9" radius={[6, 6, 0, 0]} maxBarSize={36} />
          <Line yAxisId="c" dataKey="count" name="Số báo giá" stroke="#0d9488" strokeWidth={2.25} dot={{ r: 3, fill: "#0d9488" }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
