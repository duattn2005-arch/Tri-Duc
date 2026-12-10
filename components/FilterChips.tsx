import Link from "@/components/Link";
import { X } from "lucide-react";

type Params = Record<string, string | undefined>;

// Link về trang hiện tại, giữ các tham số đang có và đổi/bỏ vài tham số (undefined = bỏ)
export function hrefWith(path: string, params: Params, patch: Params = {}) {
  const sp = new URLSearchParams(Object.entries({ ...params, ...patch }).filter(([, v]) => v) as [string, string][]);
  return `${path}${sp.size ? `?${sp}` : ""}`;
}

// "Đang lọc: <bộ lọc> ×" — bấm chip để bỏ bộ lọc đó
export function FilterChips({ chips }: { chips: ({ label: string; href: string } | false | null | undefined | "")[] }) {
  const list = chips.filter(Boolean) as { label: string; href: string }[];
  if (!list.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 mb-2">
      <span className="text-xs text-muted">Đang lọc:</span>
      {list.map((c) => (
        <Link key={c.label} href={c.href} scroll={false} className="inline-flex items-center gap-1 min-h-11 lg:min-h-9 px-3 rounded-full bg-primary-soft text-primary-strong text-xs font-semibold hover:brightness-95" aria-label={`Bỏ lọc ${c.label}`}>
          {c.label}<X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </Link>
      ))}
    </div>
  );
}
