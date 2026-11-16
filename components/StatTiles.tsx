import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { CountUp } from "./CountUp";

const Num = ({ value }: { value: number | string }) => (typeof value === "number" ? <CountUp value={value} /> : <span className="tabular-nums">{value}</span>);

// Màu đặc TRÍ ĐỨC ONE lấy từ màu đầu của dải gradient cũ ("from-emerald-600 …" → xanh ngọc)
const solidOf = (tone: string) => {
  const c = /from-(\w+)-/.exec(tone)?.[1] ?? "";
  return ({ cyan: "bg-navy", sky: "bg-blue", emerald: "bg-teal", teal: "bg-teal", amber: "bg-orange", orange: "bg-orange", rose: "bg-red", red: "bg-red", slate: "bg-coal", violet: "bg-purple", indigo: "bg-navy" } as Record<string, string>)[c] ?? "bg-navy";
};

// Thẻ KPI màu đặc: nhãn nhỏ, số to đậm, dòng phụ; icon mờ góc phải
function Kpi({ cls, label, value, note, href, alert }: { cls: string; label: React.ReactNode; value: number | string; note?: string; icon: LucideIcon; href?: string; alert?: boolean }) {
  const body = <>
    <p className="flex items-center gap-1.5 text-xs opacity-90">{label}{alert && <span className="h-2 w-2 rounded-full bg-white animate-pulse" aria-label="Cần chú ý" />}</p>
    <p className="text-[19px] font-extrabold leading-tight"><Num value={value} /></p>
    {note && <p className="text-[11px] opacity-90">{note}</p>}
  </>;
  const c = `kpi relative block h-full ${cls}`;
  return href ? <Link href={href} className={`${c} transition hover:brightness-110`}>{body}</Link> : <div className={c}>{body}</div>;
}

// Thẻ 1 (tone = dải gradient cũ "from-… to-…", đổi sang màu đặc)
export function StatTile({ label, value, note, icon, tone, href }: { label: string; value: number | string; note?: string; icon: LucideIcon; tone: string; href?: string }) {
  return <Kpi cls={solidOf(tone)} label={label} value={value} note={note} icon={icon} href={href} />;
}

// Khối đầu trang: khung trắng viền navy 2px, tiêu đề navy đậm, số nổi bật + % bên phải
export function HeroBanner({ title, badge, sub, statLabel, statValue, statNote, percent, percentLabel }: {
  title: string; badge?: string; sub: React.ReactNode; statLabel?: string; statValue?: string; statNote?: string; percent?: number; percentLabel?: string; tone?: string;
}) {
  return (
    <div className="card mb-4 border-2 border-navy dark:border-primary-line p-3 lg:p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2">
          <span className="text-base font-extrabold text-navy dark:text-primary-strong">🏢 {title}</span>
          {badge && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-strong">{badge}</span>}
        </p>
        <p className="mt-0.5 text-[13px] text-muted">{sub}</p>
      </div>
      <div className="flex items-center gap-2">
        {statLabel && (
          <div className="rounded-[10px] bg-soft px-3.5 py-1.5 text-right">
            <p className="text-[11px] text-muted">{statLabel}</p>
            <p className="text-lg font-extrabold tabular-nums text-navy dark:text-primary-strong">{statValue}</p>
            {statNote && <p className="text-[11px] text-muted">{statNote}</p>}
          </div>
        )}
        {percent != null && (
          <div className="rounded-[10px] bg-soft px-3.5 py-1.5 text-right">
            <p className="text-[11px] text-muted">{percentLabel ?? "Tỷ lệ"}</p>
            <p className="text-lg font-extrabold tabular-nums">{percent}%</p>
          </div>
        )}
      </div>
    </div>
  );
}

// Bảng màu đặc theo tên tone cũ (đủ tên class cho Tailwind)
const tones = { primary: "bg-blue", emerald: "bg-green", amber: "bg-orange", rose: "bg-red", violet: "bg-purple", sky: "bg-teal", slate: "bg-coal", yellow: "bg-[#facc15] text-[#422006]" } as const;

// Thẻ 2: cũng là thẻ KPI màu đặc; alert = chấm trắng nhấp nháy cạnh nhãn
export function MiniStat({ label, value, note, icon, tone, href, alert }: {
  label: string; value: number | string; note?: string; icon: LucideIcon; tone: keyof typeof tones; href?: string; alert?: boolean;
}) {
  return <Kpi cls={tones[tone]} label={label} value={value} note={note} icon={icon} href={href} alert={alert} />;
}
