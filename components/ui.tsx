import Link from "next/link";
import { AlertCircle, AlertTriangle, ArrowDown, ChevronRight, Cpu, Inbox, Minus } from "lucide-react";
import { imageFor, type Product } from "@/lib/catalog";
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
// Mức độ: pill có icon thay cho chấm (Khẩn cấp/Cao/Bình thường/Thấp)
const priorityIcon = { urgent: AlertCircle, high: AlertTriangle, normal: Minus, low: ArrowDown };
export const PriorityBadge = ({ p }: { p: Priority }) => {
  const Icon = priorityIcon[p];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap min-h-6 px-2 py-0.5 rounded-full border text-xs leading-tight font-semibold ${priorityStyle[p]}`}><Icon className="w-3.5 h-3.5" />{priorityLabel[p]}</span>;
};

// Ảnh đại diện: chữ cái đầu nằm dưới, ảnh (bucket công khai "avatars") phủ lên; mất mạng/ảnh lỗi vẫn thấy chữ cái
export const avatarUrl = (path?: string | null) => (path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${path}` : null);
export const UserAvatar = ({ name, path, size = 36, className = "bg-primary-soft text-primary-strong" }: { name: string; path?: string | null; size?: number; className?: string }) => (
  <span style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }} className={`relative rounded-full overflow-hidden flex items-center justify-center font-bold shrink-0 select-none ${className}`}>
    {name.trim().split(" ").pop()?.[0]?.toUpperCase() || "?"}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {path && <img src={avatarUrl(path)!} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" />}
  </span>
);

// Ảnh dòng máy (theo danh mục); không có thì hiện biểu tượng
export const DeviceImage = ({ d, products, size = 44, className = "" }: { d: { catalog_id?: string | null; name?: string | null; model?: string | null }; products: Product[]; size?: number; className?: string }) => {
  const img = imageFor(d, products);
  return (
    <span style={{ width: size, height: size }} className={`rounded-xl bg-white border border-line flex items-center justify-center shrink-0 overflow-hidden ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img ? <img src={img} alt={d.name ?? ""} loading="lazy" className="w-full h-full object-contain p-1" /> : <Cpu className="w-1/2 h-1/2 text-subtle" />}
    </span>
  );
};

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
          <thead className="bg-soft/70">
            <tr>
              {columns.map((c) => (
                <th key={c.header} className={`px-4 py-3 text-left text-[13px] font-medium text-muted ${c.className ?? ""}`}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-soft/70 transition-colors align-top">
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
