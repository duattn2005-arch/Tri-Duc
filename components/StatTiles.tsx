import Link from "@/components/Link";
import type { LucideIcon } from "lucide-react";

// Ô số liệu phẳng kiểu phần mềm nghiệp vụ (VNPT): nền trắng, nhãn nhỏ, số đậm, không gradient/ô icon/hiệu ứng.
// Giữ nguyên props cũ (icon, tone) để các trang không phải sửa; chỉ số cần chú ý (alert) tô đỏ.

function Box({ label, value, note, href, alert, big }: { label: string; value: number | string; note?: string; href?: string; alert?: boolean; big?: boolean }) {
  const body = <>
    <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
      {label}
      {alert && <span className="h-2 w-2 rounded-full bg-danger" aria-label="Cần chú ý" />}
    </span>
    <span className={`block font-bold tabular-nums ${big ? "text-2xl" : "text-xl"} ${alert ? "text-danger" : "text-fg"}`}>{typeof value === "number" ? value.toLocaleString("vi-VN") : value}</span>
    {note && <span className="block text-xs text-muted">{note}</span>}
  </>;
  const cls = `stat-box card block h-full px-4 py-3 ${href ? "hover:border-primary transition-colors" : ""}`;
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

export function StatTile({ label, value, note, href }: { label: string; value: number | string; note?: string; icon: LucideIcon; tone: string; href?: string }) {
  return <Box label={label} value={value} note={note} href={href} big />;
}

export function MiniStat({ label, value, note, href, alert }: {
  label: string; value: number | string; note?: string; icon: LucideIcon; tone: "primary" | "emerald" | "amber" | "rose" | "violet" | "sky" | "slate"; href?: string; alert?: boolean;
}) {
  return <Box label={label} value={value} note={note} href={href} alert={alert} />;
}
