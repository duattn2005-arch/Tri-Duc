import Link from "next/link";
import { ChevronRight, Inbox } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CountUp } from "./CountUp";
import { MoreMenu } from "./MoreMenu";
import { StaggerItem, StaggerList } from "./Motion";
import { priorityLabel, priorityStyle, statusLabel, statusStyle, type Priority, type TicketStatus } from "@/lib/types";

// Badge thống nhất toàn app: chấm màu + chữ
export const Pill = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap min-h-6 px-2 py-0.5 rounded-full border text-xs leading-tight font-semibold before:w-1.5 before:h-1.5 before:rounded-full before:bg-current before:opacity-80 ${className}`}>{children}</span>
);
export const StatusBadge = ({ s }: { s: TicketStatus }) => <Pill className={statusStyle[s]}>{statusLabel[s]}</Pill>;
export const PriorityBadge = ({ p }: { p: Priority }) => <Pill className={priorityStyle[p]}>{priorityLabel[p]}</Pill>;

const tones = {
  teal: "bg-primary-soft text-primary", amber: "bg-amber-50 text-amber-700", red: "bg-danger-soft text-danger",
  emerald: "bg-emerald-50 text-emerald-700", sky: "bg-sky-50 text-sky-700",
};

// Ô KPI: bấm vào mở danh sách đã lọc tương ứng
export function Kpi({ label, value, hint, icon: Icon, tone = "teal", href }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon: LucideIcon; tone?: keyof typeof tones; href?: string }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${tones[tone]}`}><Icon className="w-4 h-4" /></span>
        {href && <ChevronRight className="w-4 h-4 text-subtle" />}
      </div>
      <p className={`text-[28px] font-bold mt-2 leading-none tabular-nums ${tone === "red" && value ? "text-danger" : ""}`}>{typeof value === "number" ? <CountUp value={value} /> : value}</p>
      <p className="text-[13px] font-medium text-fg mt-1.5 leading-tight">{label}</p>
      {hint && <p className="text-xs text-muted mt-0.5">{hint}</p>}
    </>
  );
  return href
    ? <Link href={href} className="card card-hover p-3 block">{body}</Link>
    : <div className="card p-3">{body}</div>;
}

export const Empty = ({ children = "Chưa có dữ liệu" }: { children?: React.ReactNode }) => (
  <div className="card p-10 text-center text-sm text-muted">
    <span className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-soft flex items-center justify-center"><Inbox className="w-6 h-6 text-subtle" /></span>
    {children}
  </div>
);

// Cột: icon = hiện thành dòng "biểu tượng + giá trị" trên thẻ điện thoại; mobile "badge" = hàng nhãn dưới tiêu đề, "hide" = ẩn trên thẻ.
// Cột tên "Thao tác": máy tính hiện nút trong bảng, điện thoại/tablet gom vào menu "⋯".
export type Column<T> = { header: string; cell: (row: T) => React.ReactNode; className?: string; mobile?: "badge" | "hide"; icon?: LucideIcon };

// Máy tính (lg): bảng. Điện thoại: thẻ gọn; tablet: thẻ 2 cột. Cột đầu là tiêu đề thẻ.
export function DataTable<T extends { id: string }>({ rows, columns, href, empty }: { rows: T[]; columns: Column<T>[]; href?: (row: T) => string; empty?: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  const [first, ...rest] = columns;
  const badges = rest.filter((c) => c.mobile === "badge");
  const lines = rest.filter((c) => !c.mobile && c.header !== "Thao tác");
  const actions = rest.find((c) => c.header === "Thao tác");
  return (
    <>
      <div className="hidden lg:block card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-soft border-b border-line">
            <tr>
              {columns.map((c) => (
                <th key={c.header} className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted ${c.className ?? ""}`}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-primary-soft/50 transition-colors align-top">
                {columns.map((c, i) => (
                  <td key={c.header} className={`px-4 py-3 ${c.mobile === "badge" ? "md:whitespace-nowrap" : ""} ${c.className ?? ""}`}>
                    {i === 0 && href ? <Link href={href(r)} className="hover:text-primary">{c.cell(r)}</Link>
                      : c.header === "Thao tác" ? <div className="flex flex-wrap gap-1.5">{c.cell(r)}</div> : c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <StaggerList className="lg:hidden grid gap-3 md:grid-cols-2">
        {rows.map((r) => {
          const body = (
            <>
              <div className="font-semibold pr-8 leading-snug">{first.cell(r)}</div>
              {badges.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{badges.map((c) => <span key={c.header} className="contents">{c.cell(r)}</span>)}</div>}
              {lines.length > 0 && (
                <div className="mt-2 space-y-1 text-[13px] text-muted">
                  {lines.map((c) => {
                    const Icon = c.icon;
                    return (
                      <div key={c.header} className="flex items-start gap-2 min-w-0">
                        {Icon && <Icon className="w-4 h-4 mt-0.5 shrink-0 text-subtle" aria-label={c.header} />}
                        <div className="min-w-0 flex-1">{c.cell(r)}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          );
          return (
            <StaggerItem key={r.id} className={`card p-3 relative ${href ? "card-hover" : ""}`}>
              {href ? <Link href={href(r)} className="block">{body}{!actions && <ChevronRight className="absolute right-3 top-3.5 w-4 h-4 text-subtle" />}</Link> : body}
              {actions && <div className="absolute right-2 top-2"><MoreMenu>{actions.cell(r)}</MoreMenu></div>}
            </StaggerItem>
          );
        })}
      </StaggerList>
    </>
  );
}
