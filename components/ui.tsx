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
  // Khẩn cấp: glow + pulse nhẹ để nổi giữa danh sách
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap min-h-6 px-2 py-0.5 rounded-full border text-xs leading-tight font-semibold ${priorityStyle[p]} ${p === "urgent" ? "animate-pulse-dot shadow-[0_0_14px_-2px_rgba(229,57,53,0.45)]" : ""}`}><Icon className="w-3.5 h-3.5" />{priorityLabel[p]}</span>;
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

// Trạng thái trống: minh họa nhẹ + lời nhắn + nút hành động (tùy chọn); bare = không bọc thẻ (dùng bên trong thẻ khác)
export const Empty = ({ children = "Chưa có dữ liệu", icon: Icon = Inbox, action, bare = false }: { children?: React.ReactNode; icon?: LucideIcon; action?: React.ReactNode; bare?: boolean }) => (
  <div className={`${bare ? "py-8" : "card p-10"} text-center text-sm text-muted flex flex-col items-center`}>
    <span className="relative mb-3 w-16 h-16 flex items-center justify-center" aria-hidden>
      <span className="absolute inset-0 rounded-[22px] bg-grad opacity-15 rotate-6" />
      <span className="absolute inset-1 rounded-[18px] bg-surface border border-line shadow-sm" />
      <Icon className="relative w-7 h-7 text-primary" />
    </span>
    <div className="max-w-xs">{children}</div>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
export const EmptyState = Empty;

// Khối có tiêu đề (kiểu Panel TRÍ ĐỨC ONE): icon nhỏ cùng màu + tiêu đề 18px đậm, nút bên phải
export function Card({ title, icon: Icon, action, className = "", children }: { title?: React.ReactNode; icon?: LucideIcon; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={`card p-3 lg:p-4 ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <h2 className="text-lg font-bold flex items-center gap-2">{Icon && <Icon className="w-5 h-5 text-primary-strong" />}{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

// Ô chỉ số → thẻ KPI màu đặc (màu suy từ tone chữ cũ); có href thì bấm được
const statSolid = (tone: string) => /danger|rose|red/.test(tone) ? "bg-red" : /emerald|green/.test(tone) ? "bg-green" : /medical|teal/.test(tone) ? "bg-teal" : /amber|orange/.test(tone) ? "bg-orange" : /violet|purple/.test(tone) ? "bg-purple" : "bg-blue";
export function StatCard({ label, value, tone = "text-primary", hint, href }: { label: string; value: number; icon: LucideIcon; tone?: string; hint?: React.ReactNode; href?: string }) {
  const body = (
    <>
      <p className="text-xs opacity-90">{label}</p>
      <p className="text-[19px] font-extrabold leading-tight tabular-nums"><CountUp value={value} /></p>
      {hint && <p className="text-[11px] opacity-90">{hint}</p>}
    </>
  );
  const cls = `kpi relative block ${statSolid(tone)}`;
  return href ? <Link href={href} className={`${cls} transition hover:brightness-110`}>{body}</Link> : <div className={cls}>{body}</div>;
}

// Cột: icon = hiện thành dòng "biểu tượng + giá trị" trên thẻ điện thoại; mobile "badge" = hàng nhãn dưới tiêu đề, "hide" = ẩn trên thẻ.
// Cột tên "Thao tác": máy tính hiện nút trong bảng, điện thoại/tablet gom vào menu "⋯".
// label: trên thẻ điện thoại hiện "Tên cột ....... giá trị" (dùng cho cột số liệu, tránh số đứng trơ không nhãn).
export type Column<T> = { header: string; cell: (row: T) => React.ReactNode; className?: string; mobile?: "badge" | "hide"; icon?: LucideIcon; label?: boolean };

// Máy tính (lg): bảng. Điện thoại: thẻ gọn; tablet: thẻ 2 cột. Cột đầu là tiêu đề thẻ.
// tone: tô cả dòng ("danger" đỏ nhạt, "warn" vàng nhạt) để dòng cần chú ý nổi lên
const rowTone = { danger: "bg-danger-soft/60 hover:bg-danger-soft", warn: "bg-amber-50/70 hover:bg-amber-50 dark:bg-amber-500/10 dark:hover:bg-amber-500/15" } as const;
const cardTone = { danger: "border-l-4 border-l-danger", warn: "border-l-4 border-l-amber-500" } as const;
export function DataTable<T extends { id: string }>({ rows, columns, href, empty, emptyAction, tone }: { rows: T[]; columns: Column<T>[]; href?: (row: T) => string; empty?: string; emptyAction?: React.ReactNode; tone?: (row: T) => keyof typeof rowTone | undefined | null | false }) {
  if (!rows.length) return <Empty action={emptyAction}>{empty}</Empty>;
  const toneOf = (r: T) => tone?.(r) || undefined;
  const [first, ...rest] = columns;
  const badges = rest.filter((c) => c.mobile === "badge");
  const lines = rest.filter((c) => !c.mobile && c.header !== "Thao tác");
  const actions = rest.find((c) => c.header === "Thao tác");
  return (
    <>
      <div className="hidden lg:block card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-th">
            <tr>
              {columns.map((c) => (
                <th key={c.header} className={`px-3 py-2 text-left text-sm font-semibold text-fg border-b border-row ${c.header === "Thao tác" ? "w-px whitespace-nowrap" : ""} ${c.className ?? ""}`}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-row">
            {rows.map((r) => (
              <tr key={r.id} className={`transition-colors align-top ${toneOf(r) ? rowTone[toneOf(r)!] : "hover:bg-soft/70"}`}>
                {columns.map((c, i) => (
                  <td key={c.header} className={`px-3 py-2 ${c.mobile === "badge" ? "md:whitespace-nowrap" : ""} ${c.className ?? ""}`}>
                    {i === 0 && href ? <Link href={href(r)} className="hover:text-primary">{c.cell(r)}</Link>
                      : c.header === "Thao tác" ? <div className="flex gap-1.5">{c.cell(r)}</div> : c.cell(r)}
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
                    if (c.label) return (
                      <div key={c.header} className="flex items-center justify-between gap-3">
                        <span>{c.header}</span><span className="text-fg text-right tabular-nums">{c.cell(r)}</span>
                      </div>
                    );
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
            <StaggerItem key={r.id} className={`card p-3 relative ${href ? "card-hover" : ""} ${toneOf(r) ? cardTone[toneOf(r)!] : ""}`}>
              {href ? <Link href={href(r)} className="block">{body}{!actions && <ChevronRight className="absolute right-3 top-3.5 w-4 h-4 text-subtle" />}</Link> : body}
              {actions && <div className="absolute right-2 top-2"><MoreMenu>{actions.cell(r)}</MoreMenu></div>}
            </StaggerItem>
          );
        })}
      </StaggerList>
    </>
  );
}

// ===== TRÍ ĐỨC ONE: thành phần dùng chung =====

// Thẻ KPI màu đặc: color = class nền (bg-navy, bg-red, bg-orange, bg-blue, bg-teal, bg-purple, bg-mustard, bg-green, bg-coal)
export function KpiCard({ color, label, value, sub, href }: { color: string; label: string; value: React.ReactNode; sub?: React.ReactNode; href?: string }) {
  const body = <>
    <p className="text-xs opacity-90">{label}</p>
    <p className="text-[19px] font-extrabold leading-tight tabular-nums">{value}</p>
    {sub != null && <p className="text-[11px] opacity-90">{sub}</p>}
  </>;
  return href ? <Link href={href} className={`kpi ${color} transition hover:brightness-110`}>{body}</Link> : <div className={`kpi ${color}`}>{body}</div>;
}
export const KpiRow = ({ children }: { children: React.ReactNode }) => <div className="flex flex-wrap gap-2 mt-2.5">{children}</div>;

// Khối trắng: tiêu đề (có emoji) bên trái, ô tìm/chip/nút bên phải
export function Panel({ title, actions, className = "", children }: { title?: React.ReactNode; actions?: React.ReactNode; className?: string; children?: React.ReactNode }) {
  return (
    <section className={`card p-3 lg:p-4 mb-4 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center gap-2 mb-2">
          {title && <h3 className="flex-1 text-lg font-bold min-w-[12rem]">{title}</h3>}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

// Chip lọc dạng viên thuốc (Link giữ tham số URL)
export const FilterChip = ({ href, on, children }: { href: string; on?: boolean; children: React.ReactNode }) => (
  <Link href={href} scroll={false} aria-current={on ? "true" : undefined} className={`chip ${on ? "chip-on" : ""}`}>{children}</Link>
);

// Hộp cảnh báo: warn = vàng, err = đỏ
export const WarnBox = ({ variant = "warn", children }: { variant?: "warn" | "err"; children: React.ReactNode }) => (
  <div className={`warn ${variant === "err" ? "warn-err" : ""} my-1`} role={variant === "err" ? "alert" : undefined}>{children}</div>
);

// Chú thích chấm màu: [nhãn, mã màu]
export const StatusLegend = ({ items }: { items: [string, string][] }) => (
  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
    {items.map(([label, color]) => <span key={label} className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-[3px]" style={{ background: color }} />{label}</span>)}
  </div>
);

// Thanh tiến độ tím (> 90% đỏ)
export const ProgressBar = ({ value }: { value: number }) => {
  const v = Math.max(0, Math.min(100, value));
  return <div className="h-1.5 rounded-full bg-row overflow-hidden" role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}><div className={`h-full rounded-full ${v > 90 ? "bg-red" : "bg-purple"}`} style={{ width: `${v}%` }} /></div>;
};

// Ô số liệu nền xám nhạt
export const StatBox = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="rounded-xl bg-soft px-3 py-2"><p className="text-xs text-muted">{label}</p><p className="text-lg font-extrabold tabular-nums">{value}</p></div>
);
