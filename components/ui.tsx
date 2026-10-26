import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { priorityLabel, priorityStyle, statusLabel, statusStyle, type Priority, type TicketStatus } from "@/lib/types";

export const Pill = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${className}`}>{children}</span>
);
export const StatusBadge = ({ s }: { s: TicketStatus }) => <Pill className={statusStyle[s]}>{statusLabel[s]}</Pill>;
export const PriorityBadge = ({ p }: { p: Priority }) => <Pill className={priorityStyle[p]}>{priorityLabel[p]}</Pill>;

export function Kpi({ label, value, hint, icon: Icon, tone = "teal" }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon: LucideIcon; tone?: "teal" | "amber" | "rose" | "emerald" | "sky" }) {
  const tones = {
    teal: "bg-[#ddfbff] text-[#0e7c86]", amber: "bg-amber-50 text-amber-600", rose: "bg-rose-50 text-rose-600",
    emerald: "bg-emerald-50 text-emerald-600", sky: "bg-sky-50 text-sky-600",
  };
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-wide uppercase text-[#505f76]">{label}</p>
        <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${tones[tone]}`}><Icon className="w-4.5 h-4.5" /></span>
      </div>
      <p className="text-2xl font-bold mt-1">{value}</p>
      {hint && <p className="text-xs text-[#64748b] mt-1">{hint}</p>}
    </div>
  );
}

export const Empty = ({ children = "Chưa có dữ liệu" }: { children?: React.ReactNode }) => (
  <div className="card p-8 text-center text-sm text-[#64748b]">{children}</div>
);

export type Column<T> = { header: string; cell: (row: T) => React.ReactNode; className?: string };

// Bảng trên máy tính, danh sách thẻ trên điện thoại. Cột đầu là tiêu đề thẻ.
export function DataTable<T extends { id: string }>({ rows, columns, href, empty }: { rows: T[]; columns: Column<T>[]; href?: (row: T) => string; empty?: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  const [first, ...rest] = columns;
  return (
    <>
      <div className="hidden md:block card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#f8fafc] border-b border-[#e2e8f0]">
            <tr>
              {columns.map((c) => (
                <th key={c.header} className={`px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-[#505f76] ${c.className ?? ""}`}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f5f9]">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-[#f8fafc] align-top">
                {columns.map((c, i) => (
                  <td key={c.header} className={`px-4 py-3 ${c.className ?? ""}`}>
                    {i === 0 && href ? <Link href={href(r)} className="hover:text-[#0e7c86]">{c.cell(r)}</Link> : c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="md:hidden space-y-3">
        {rows.map((r) => {
          const body = (
            <>
              <div className="font-semibold">{first.cell(r)}</div>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
                {rest.map((c) => (
                  <div key={c.header} className="contents">
                    <dt className="text-xs text-[#64748b] pt-0.5">{c.header}</dt>
                    <dd className="min-w-0">{c.cell(r)}</dd>
                  </div>
                ))}
              </dl>
            </>
          );
          return (
            <li key={r.id} className="card p-4">
              {href ? <Link href={href(r)} className="block">{body}</Link> : body}
            </li>
          );
        })}
      </ul>
    </>
  );
}
