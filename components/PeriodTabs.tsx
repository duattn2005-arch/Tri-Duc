import Link from "@/components/Link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { hrefWith } from "@/components/FilterChips";
import { periodLabel, periodRange, type PeriodKind } from "@/lib/period";

// Chọn kỳ báo cáo (?ky=ngay|tuan|thang|quy&ngay=YYYY-MM-DD) + nút kỳ trước/sau
export function readPeriod(params: Record<string, string | undefined>, kinds: PeriodKind[], def: PeriodKind) {
  const kind = (kinds.includes(params.ky as PeriodKind) ? params.ky : def) as PeriodKind;
  return { kind, ...periodRange(kind, params.ngay) };
}

export function PeriodTabs({ path, params, kinds, kind, prev, next, label }: {
  path: string; params: Record<string, string | undefined>; kinds: PeriodKind[]; kind: PeriodKind; prev: string; next: string; label: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <div className="grid gap-1 rounded-xl border border-line bg-surface p-1" style={{ gridTemplateColumns: `repeat(${kinds.length}, minmax(0, 1fr))` }}>
        {kinds.map((k) => (
          <Link key={k} href={hrefWith(path, params, { ky: k, ngay: undefined })} className={`rounded-lg px-3 py-1.5 text-center text-sm font-medium ${k === kind ? "bg-primary text-white" : "hover:bg-soft"}`}>{periodLabel[k]}</Link>
        ))}
      </div>
      <div className="flex items-center gap-1">
        <Link href={hrefWith(path, params, { ky: kind, ngay: prev })} className="btn-outline px-2" aria-label="Kỳ trước"><ChevronLeft className="w-4 h-4" /></Link>
        <span className="px-2 text-sm font-semibold">{label}</span>
        <Link href={hrefWith(path, params, { ky: kind, ngay: next })} className="btn-outline px-2" aria-label="Kỳ sau"><ChevronRight className="w-4 h-4" /></Link>
      </div>
    </div>
  );
}
