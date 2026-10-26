import Link from "next/link";
import { ChevronRight } from "lucide-react";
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
    <div className="card p-3 sm:p-4">
      <div className="flex items-center gap-2">
        <span className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${tones[tone]}`}><Icon className="w-4 h-4" /></span>
        <p className="text-xs sm:text-[13px] font-medium text-[#505f76] leading-tight">{label}</p>
      </div>
      <p className="text-2xl sm:text-[28px] font-bold mt-2 leading-none">{value}</p>
      {hint && <p className="text-[11px] sm:text-xs text-[#64748b] mt-1.5 truncate">{hint}</p>}
    </div>
  );
}

export const Empty = ({ children = "Chưa có dữ liệu" }: { children?: React.ReactNode }) => (
  <div className="card p-8 text-center text-sm text-[#64748b]">{children}</div>
);

// mobile: "badge" = hiện thành nhãn ngay dưới tiêu đề thẻ, "hide" = ẩn trên điện thoại. Cột "Thao tác" tự xuống chân thẻ.
export type Column<T> = { header: string; cell: (row: T) => React.ReactNode; className?: string; mobile?: "badge" | "hide" };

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
      <ul className="md:hidden space-y-2.5">
        {rows.map((r) => {
          const badges = rest.filter((c) => c.mobile === "badge");
          const fields = rest.filter((c) => !c.mobile && c.header !== "Thao tác");
          const actions = rest.find((c) => c.header === "Thao tác");
          const body = (
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{first.cell(r)}</div>
                {badges.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{badges.map((c) => <span key={c.header}>{c.cell(r)}</span>)}</div>}
                {fields.length > 0 && (
                  <dl className="mt-2.5 space-y-1 text-[13px]">
                    {fields.map((c) => (
                      <div key={c.header} className="flex gap-2">
                        <dt className="w-24 shrink-0 text-[11px] text-[#94a3b8] pt-0.5">{c.header}</dt>
                        <dd className="min-w-0 flex-1">{c.cell(r)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
              {href && <ChevronRight className="w-4 h-4 text-[#94a3b8] mt-1 shrink-0" />}
            </div>
          );
          return (
            <li key={r.id} className="card p-3.5">
              {href ? <Link href={href(r)} className="block">{body}</Link> : body}
              {actions && <div className="mt-3 pt-3 border-t border-[#f1f5f9]">{actions.cell(r)}</div>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
