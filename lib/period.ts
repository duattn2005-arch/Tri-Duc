import { dayKey } from "./format";

export type PeriodKind = "ngay" | "tuan" | "thang" | "quy";
export const periodLabel: Record<PeriodKind, string> = { ngay: "Ngày", tuan: "Tuần", thang: "Tháng", quy: "Quý" };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T00:00:00Z`);

// Khoảng ngày (YYYY-MM-DD, tính cả 2 đầu) của kỳ chứa ngày `at`; tuần bắt đầu thứ Hai
export function periodRange(kind: PeriodKind, at = dayKey(new Date())) {
  const d = utc(/^\d{4}-\d{2}-\d{2}$/.test(at) ? at : dayKey(new Date()));
  const y = d.getUTCFullYear(), m = d.getUTCMonth();
  let from: Date, to: Date;
  if (kind === "ngay") from = to = d;
  else if (kind === "tuan") { from = new Date(d); from.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); to = new Date(from); to.setUTCDate(from.getUTCDate() + 6); }
  else if (kind === "thang") { from = new Date(Date.UTC(y, m, 1)); to = new Date(Date.UTC(y, m + 1, 0)); }
  else { const q = Math.floor(m / 3); from = new Date(Date.UTC(y, q * 3, 1)); to = new Date(Date.UTC(y, q * 3 + 3, 0)); }
  const f = iso(from), t = iso(to);
  const dm = (s: string) => s.split("-").reverse().join("/");
  const label = kind === "ngay" ? dm(f) : kind === "thang" ? `Tháng ${m + 1}/${y}` : kind === "quy" ? `Quý ${Math.floor(m / 3) + 1}/${y}` : `${dm(f)} – ${dm(t)}`;
  // Kỳ trước / sau: lùi/tiến từ đầu kỳ
  const shift = (n: number) => { const x = utc(n < 0 ? f : t); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
  return { from: f, to: t, label, prev: shift(-1), next: shift(1) };
}

// "YYYY-MM" -> khoảng ngày của tháng
export const monthRange = (thang?: string) => periodRange("thang", thang && /^\d{4}-\d{2}$/.test(thang) ? `${thang}-01` : undefined);
