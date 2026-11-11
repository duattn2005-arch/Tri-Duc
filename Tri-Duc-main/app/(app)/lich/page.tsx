import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { requireTech, isStaff } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { getOptions } from "@/lib/options";
import { createClient } from "@/lib/supabase/server";
import { Calendar, type CalTicket } from "./Calendar";

const addDays = (d: string, n: number) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
// Ngày 1 của tháng (d) cộng n tháng
const addMonths = (d: string, n: number) => {
  const x = new Date(`${d.slice(0, 7)}-01T00:00:00Z`);
  x.setUTCMonth(x.getUTCMonth() + n);
  return x.toISOString().slice(0, 10);
};
const isDay = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(+new Date(v));
const dmy = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const daysBetween = (a: string, b: string) => Math.round((+new Date(b) - +new Date(a)) / 864e5);

type Kieu = "ngay" | "tuan" | "thang" | "quy" | "nam" | "khoang";
// [tên tab, kỳ hiện tại, kỳ trước, kỳ sau]
const kieuLabel: Record<Kieu, [string, string, string, string]> = {
  ngay: ["Ngày", "Hôm nay", "Hôm trước", "Hôm sau"],
  tuan: ["Tuần", "Tuần này", "Tuần trước", "Tuần sau"],
  thang: ["Tháng", "Tháng này", "Tháng trước", "Tháng sau"],
  quy: ["Quý", "Quý này", "Quý trước", "Quý sau"],
  nam: ["Năm", "Năm nay", "Năm trước", "Năm sau"],
  khoang: ["Tùy chọn", "", "", ""]
};

// Khoảng [from, to) theo kiểu xem + mốc kỳ trước/sau + nhãn
function range(kieu: Kieu, anchor: string, tu?: string, den?: string) {
  if (kieu === "ngay") {
    const from = anchor;
    const to = addDays(anchor, 1);
    return { from, to, prev: addDays(anchor, -1), next: addDays(anchor, 1), label: dmy(anchor) };
  }
  if (kieu === "tuan") {
    const from = addDays(anchor, -((new Date(`${anchor}T00:00:00Z`).getUTCDay() + 6) % 7));
    const to = addDays(from, 7);
    return { from, to, prev: addDays(from, -7), next: to, label: `${from.slice(8)}/${from.slice(5, 7)} – ${dmy(addDays(to, -1))}` };
  }
  if (kieu === "khoang") {
    let a = isDay(tu) ? tu! : anchor, b = isDay(den) ? den! : a;
    if (b < a) [a, b] = [b, a];
    if (daysBetween(a, b) > 366) b = addDays(a, 366); // tối đa 1 năm cho nhẹ trang
    const len = daysBetween(a, b) + 1;
    return { from: a, to: addDays(b, 1), prev: addDays(a, -len), next: addDays(a, len), prevTo: addDays(a, -1), nextTo: addDays(b, len), label: `${dmy(a)} – ${dmy(b)}` };
  }
  const y = anchor.slice(0, 4), m = +anchor.slice(5, 7);
  const step = kieu === "thang" ? 1 : kieu === "quy" ? 3 : 12;
  const from = kieu === "thang" ? `${anchor.slice(0, 7)}-01` : kieu === "quy" ? `${y}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, "0")}-01` : `${y}-01-01`;
  const label = kieu === "thang" ? `Tháng ${m}/${y}` : kieu === "quy" ? `Quý ${Math.floor((m - 1) / 3) + 1}/${y}` : `Năm ${y}`;
  return { from, to: addMonths(from, step), prev: addMonths(from, -step), next: addMonths(from, step), label };
}

export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ kieu?: string; ngay?: string; tuan?: string; tu?: string; den?: string; xem?: string }> }) {
  const sp = await searchParams;
  const kieu: Kieu = sp.kieu && sp.kieu in kieuLabel ? (sp.kieu as Kieu) : "tuan";
  const anchor = isDay(sp.ngay) ? sp.ngay! : isDay(sp.tuan) ? sp.tuan! : dayKey(new Date());
  const profile = await requireTech();
  const staff = isStaff(profile.role);
  const r = range(kieu, anchor, sp.tu, sp.den);
  const days = Array.from({ length: daysBetween(r.from, r.to) }, (_, i) => addDays(r.from, i));
  const link = (k: Kieu, ngay?: string, extra = "") => `/lich?kieu=${k}${ngay ? `&ngay=${ngay}` : ""}${extra}`;
  const prevHref = kieu === "khoang" ? link(kieu, undefined, `&tu=${r.prev}&den=${r.prevTo}`) : link(kieu, r.prev);
  const nextHref = kieu === "khoang" ? link(kieu, undefined, `&tu=${r.next}&den=${r.nextTo}`) : link(kieu, r.next);
  // Nút giữa gọi đúng tên kỳ đang xem; xa hơn ±1 kỳ thì thành nút quay về kỳ hiện tại
  const cur = range(kieu, dayKey(new Date()));
  const [, nowName, prevName, nextName] = kieuLabel[kieu];
  // Xem tuần trên máy tính: theo giờ (mặc định) hoặc theo KTV (kéo thả phân công)
  const view = sp.xem === "ktv" ? "ktv" : "gio";
  const relName = r.from === cur.from ? nowName : r.from === cur.prev ? prevName : r.from === cur.next ? nextName : `Về ${nowName.toLowerCase()}`;

  const supabase = await createClient();
  const cols = "id, code, title, status, priority, technician_id, scheduled_start, scheduled_end, devices(location), customers(name)";
  const [{ data: week }, { data: pool }, o] = await Promise.all([
    supabase.from("tickets").select(cols).gte("scheduled_start", `${r.from}T00:00:00+07:00`).lt("scheduled_start", `${r.to}T00:00:00+07:00`).neq("status", "cancelled").order("scheduled_start").limit(2000),
    staff ? supabase.from("tickets").select(cols).is("scheduled_start", null).not("status", "in", "(done,cancelled)").order("created_at") : { data: [] },
    staff ? getOptions() : null,
  ]);
  const techs = staff ? o!.technicians : [{ id: profile.id, full_name: profile.full_name }];

  return (
    <>
      <PageHeader
        title="Lịch làm việc"
        subtitle="Lịch hẹn sửa chữa, bảo trì của kỹ thuật viên"
      />
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <nav className="grid grid-cols-6 w-full sm:w-auto sm:flex p-1 bg-soft rounded-xl" aria-label="Kiểu xem lịch">
          {(Object.keys(kieuLabel) as Kieu[]).map((k) => (
            <Link key={k} href={k === "khoang" ? link(k, undefined, `&tu=${r.from}&den=${addDays(r.to, -1)}`) : link(k, kieu === "khoang" ? r.from : anchor)}className={`min-h-10 sm:min-h-0 flex items-center justify-center px-1 sm:px-2.5 py-1.5 rounded-lg text-[13px] sm:text-sm leading-tight text-center font-semibold sm:whitespace-nowrap ${k === kieu ? "bg-surface shadow-sm text-primary" : "text-muted"}`}>{kieuLabel[k][0]}</Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-1.5">
          <Link href={prevHref} className="btn-outline px-2" aria-label="Kỳ trước"><ChevronLeft className="w-4 h-4" /></Link>
          {kieu !== "khoang" && <Link href={link(kieu)} className={`btn-outline whitespace-nowrap ${r.from === cur.from ? "text-primary border-primary/40 bg-primary-soft" : ""}`}>{relName}</Link>}
          <Link href={nextHref} className="btn-outline px-2" aria-label="Kỳ sau"><ChevronRight className="w-4 h-4" /></Link>
          <span className="text-sm font-semibold ml-1 whitespace-nowrap">{r.label}</span>
        </div>
        {kieu === "tuan" && (
          <nav className="hidden md:flex p-1 bg-soft rounded-xl ml-auto" aria-label="Cách xem tuần">
            {([["gio", "Theo giờ"], ["ktv", "Theo KTV"]] as const).map(([v, label]) => (
              <Link key={v} href={link("tuan", anchor, v === "ktv" ? "&xem=ktv" : "")} className={`px-2.5 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap ${view === v ? "bg-surface shadow-sm text-primary" : "text-muted"}`}>{label}</Link>
            ))}
          </nav>
        )}
        {kieu === "khoang" && (
          <form action="/lich" className="flex flex-wrap items-end gap-2 w-full sm:w-auto">
            <input type="hidden" name="kieu" value="khoang" />
            <label className="flex-1 min-w-36"><span className="label">Từ ngày</span><input type="date" name="tu" defaultValue={r.from} required className="input" /></label>
            <label className="flex-1 min-w-36"><span className="label">Đến ngày</span><input type="date" name="den" defaultValue={addDays(r.to, -1)} required className="input" /></label>
            <button type="submit" className="btn-primary">Xem</button>
          </form>
        )}
      </div>
      <Calendar kieu={kieu} days={days} techs={techs} tickets={(week ?? []) as unknown as CalTicket[]} unscheduled={(pool ?? []) as unknown as CalTicket[]} canEdit={staff} view={view} nav={{ prev: `${prevHref}${view === "ktv" ? "&xem=ktv" : ""}`, next: `${nextHref}${view === "ktv" ? "&xem=ktv" : ""}` }} />
    </>
  );
}
