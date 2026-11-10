"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Clock, MapPin, UserRound } from "lucide-react";
import { dayKey, fmtTime } from "@/lib/format";
import { priorityLabel, priorityStyle, statusDot, statusLabel, statusStyle, type Priority, type TicketStatus } from "@/lib/types";
import { moveTicket } from "./actions";

export type CalTicket = { id: string; code: string; title: string; status: TicketStatus; priority: Priority; technician_id: string | null; scheduled_start: string | null; scheduled_end?: string | null; devices?: { location: string | null } | null; customers?: { name: string } | null };

const weekday = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const monHead = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
export type Kieu = "ngay" | "tuan" | "thang" | "quy" | "nam" | "khoang";

const addDays = (d: string, n: number) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
// Các tuần (bắt đầu thứ 2) phủ trọn tháng có ngày đầu `first`
const monthCells = (first: string) => {
  const start = addDays(first, -((new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7));
  const cells: string[] = [];
  for (let d = start; d.slice(0, 7) <= first.slice(0, 7) || cells.length % 7; d = addDays(d, 1)) cells.push(d);
  return cells;
};
const weekHref = (d: string) => `/lich?kieu=tuan&ngay=${d}`;
const statusBorder: Record<TicketStatus, string> = {
  new: "border-l-slate-400", assigned: "border-l-primary", in_progress: "border-l-violet-500", waiting_parts: "border-l-amber-500", done: "border-l-emerald-500", cancelled: "border-l-slate-300",
};
// Số phút từ 00:00 theo giờ VN
const toMin = (iso: string) => { const [h, m] = fmtTime(iso).split(":").map(Number); return h * 60 + m; };

export function Calendar({ days, techs, tickets, unscheduled, canEdit, kieu = days.length > 7 ? "khoang" : "tuan", view = "gio", nav }: { days: string[]; techs: { id: string; full_name: string }[]; tickets: CalTicket[]; unscheduled: CalTicket[]; canEdit: boolean; kieu?: Kieu; view?: "gio" | "ktv"; nav?: { prev: string; next: string } }) {
  // Chọn bằng chạm (điện thoại) hoặc kéo thả (máy tính)
  const [picked, setPicked] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const today = dayKey(new Date());
  // Kỳ dài hơn 1 tuần (tháng/quý/năm/khoảng ngày): danh sách theo ngày, chỉ các ngày có lịch
  const long = days.length > 7;
  const byDay = new Map<string, CalTicket[]>();
  for (const t of [...tickets].sort((a, b) => (a.scheduled_start ?? "").localeCompare(b.scheduled_start ?? "")))
    if (t.scheduled_start && techs.some((p) => p.id === t.technician_id)) byDay.set(dayKey(t.scheduled_start), [...(byDay.get(dayKey(t.scheduled_start)) ?? []), t]);
  const months = kieu === "thang" || kieu === "quy" || kieu === "nam" ? [...new Set(days.map((d) => `${d.slice(0, 7)}-01`))] : [];

  // Lịch tháng: ô lớn có thẻ phiếu (máy tính) / chấm màu (điện thoại); mini (quý, năm): tô đậm theo số phiếu
  const Month = ({ first, mini }: { first: string; mini?: boolean }) => (
    <section className={mini ? "card p-3" : "card p-2 md:p-3"}>
      {mini && <h3 className="text-sm font-semibold mb-1.5">Tháng {+first.slice(5, 7)}/{first.slice(0, 4)}</h3>}
      <div className="grid grid-cols-7 text-center text-[13px] font-semibold text-muted mb-1">{monHead.map((w) => <span key={w}>{w}</span>)}</div>
      <div className={`grid grid-cols-7 ${mini ? "gap-0.5" : "gap-px bg-line border border-line rounded-lg overflow-hidden"}`}>
        {monthCells(first).map((d) => {
          const inMonth = d.slice(0, 7) === first.slice(0, 7);
          const list = inMonth ? byDay.get(d) ?? [] : [];
          if (mini) {
            if (!inMonth) return <span key={d} />;
            return (
              <Link key={d} href={weekHref(d)} title={list.length ? `${list.length} lịch hẹn` : "Không có lịch hẹn"}
                className={`h-7 flex items-center justify-center rounded-md text-[13px] ${list.length >= 3 ? "bg-primary text-white font-bold" : list.length ? "bg-primary-soft text-primary-strong font-bold" : "text-muted hover:bg-soft"} ${d === today ? "ring-2 ring-primary" : ""}`}>
                {+d.slice(8)}
              </Link>
            );
          }
          return (
            <div key={d} className={`min-h-16 md:min-h-28 p-1 md:p-1.5 bg-surface ${inMonth ? "" : "opacity-40"} ${d === today ? "bg-primary-soft/40" : ""}`}>
              <Link href={weekHref(d)} className={`inline-flex w-7 h-7 items-center justify-center rounded-full text-[13px] font-semibold ${d === today ? "bg-primary text-white" : "hover:bg-soft"}`}>{+d.slice(8)}</Link>
              <div className="hidden md:block space-y-1 mt-0.5">
                {list.slice(0, 3).map((t) => (
                  <Link key={t.id} href={`/phieu/${t.id}`} className={`block rounded-md border px-1.5 py-0.5 text-[13px] leading-snug break-words ${statusStyle[t.status]}`}>
                    <span className="font-mono font-semibold">{fmtTime(t.scheduled_start)}</span> <span className="text-fg">{t.title || "—"}</span>
                  </Link>
                ))}
                {list.length > 3 && <Link href={weekHref(d)} className="block text-[13px] font-semibold text-primary">+{list.length - 3} phiếu nữa</Link>}
              </div>
              <div className="md:hidden flex flex-wrap gap-0.5 mt-0.5">
                {list.slice(0, 4).map((t) => <span key={t.id} className={`w-2 h-2 rounded-full ${statusDot[t.status]}`} title={statusLabel[t.status]} />)}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  // Lưới giờ kiểu thời khóa biểu (máy tính, xem tuần): hàng = giờ, cột = ngày.
  // Hàng cao theo nội dung (giờ trống thấp gọn); phiếu chiếm các giờ nó phủ (rowSpan), phiếu trùng giờ gộp chung 1 ô xếp chồng
  const TimeGrid = () => {
    const perDay = days.map((d) => {
      const list = tickets
        .filter((t) => t.scheduled_start && dayKey(t.scheduled_start) === d && techs.some((p) => p.id === t.technician_id))
        .map((t) => {
          const st = toMin(t.scheduled_start!);
          const en = !t.scheduled_end ? st + 120 : dayKey(t.scheduled_end) === d ? Math.max(toMin(t.scheduled_end), st + 30) : 24 * 60;
          return { t, a: Math.floor(st / 60), b: Math.max(Math.ceil(en / 60), Math.floor(st / 60) + 1) };
        })
        .sort((x, y) => x.a - y.a || y.b - x.b);
      const groups: { a: number; b: number; items: CalTicket[] }[] = [];
      for (const x of list) {
        const g = groups[groups.length - 1];
        if (g && x.a < g.b) { g.b = Math.max(g.b, x.b); g.items.push(x.t); } else groups.push({ a: x.a, b: x.b, items: [x.t] });
      }
      return groups;
    });
    const all = perDay.flat();
    const h0 = Math.min(7, ...all.map((g) => g.a));
    const h1 = Math.max(18, ...all.map((g) => g.b));
    const hours = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
    const tech = (t: CalTicket) => techs.find((p) => p.id === t.technician_id)?.full_name ?? "—";
    return (
      <div className="hidden md:block overflow-hidden rounded-[20px] border border-line bg-surface shadow-[0_6px_20px_-8px_rgba(15,60,70,0.08)]">
        <table className="w-full table-fixed border-collapse text-xs">
          <thead>
            <tr>
              <th className="w-[72px] bg-soft text-muted border-b border-line">
                {nav && <span className="flex justify-center gap-1">
                  <Link href={nav.prev} aria-label="Tuần trước" className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-surface hover:text-primary">←</Link>
                  <Link href={nav.next} aria-label="Tuần sau" className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-surface hover:text-primary">→</Link>
                </span>}
              </th>
              {days.map((d) => {
                const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
                return (
                  <th key={d} className={`py-2.5 px-1 border-l border-b border-line text-[13px] ${d === today ? "bg-primary-soft text-primary-strong" : "bg-surface text-fg"}`}>
                    <span className="font-bold">{wd === 0 ? "Chủ nhật" : `Thứ ${wd + 1}`}</span> <span className="font-normal text-muted">({d.slice(8)}/{d.slice(5, 7)})</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {hours.map((h) => (
              <tr key={h}>
                <th className="h-10 bg-soft text-muted text-[13px] font-semibold tabular-nums border-t border-line align-middle">{String(h).padStart(2, "0")}:00</th>
                {days.map((d, di) => {
                  const g = perDay[di].find((x) => x.a === h);
                  if (!g && perDay[di].some((x) => x.a < h && h < x.b)) return null; // ô đã bị phiếu phía trên chiếm
                  return (
                    <td key={d} rowSpan={g ? g.b - g.a : 1} className={`p-0 align-top border-l border-t border-line ${g ? "h-px" : ""} ${d === today && !g ? "bg-primary-soft/25" : ""}`}>
                      {g && (
                        <div className="h-full flex flex-col">
                          {g.items.map((t) => (
                            <Link key={t.id} href={`/phieu/${t.id}`} className={`flex-1 flex flex-col px-2 pt-1.5 pb-1 border ${statusBorder[t.status].replace("border-l-", "border-")} ${statusStyle[t.status]} text-fg leading-[1.5] hover:brightness-[0.97]`}>
                              {/* Màu thẻ = trạng thái (chú thích phía trên); nhãn trạng thái chỉ đọc cho trình đọc màn hình */}
                              <p className="font-semibold text-fg leading-snug">{t.title || "—"}<span className="sr-only">, {statusLabel[t.status]}</span></p>
                              <p className="font-mono text-[11px] text-muted">{t.code}</p>
                              <p className="mt-1 flex items-center gap-1 font-semibold text-fg tabular-nums"><Clock className="w-3.5 h-3.5 shrink-0" />{fmtTime(t.scheduled_start)}–{t.scheduled_end ? fmtTime(t.scheduled_end) : "?"}</p>
                              <p className="flex items-start gap-1 text-muted"><UserRound className="w-3.5 h-3.5 mt-[3px] shrink-0" />{tech(t)}</p>
                              {(t.devices?.location || t.customers?.name) && <p className="flex items-start gap-1 text-muted"><MapPin className="w-3.5 h-3.5 mt-[3px] shrink-0" />{[t.devices?.location, t.customers?.name].filter(Boolean).join(" · ")}</p>}
                            </Link>
                          ))}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const drop = (ticketId: string | undefined, techId: string, day: string) => {
    if (!canEdit || !ticketId) return;
    setPicked(undefined);
    start(async () => {
      const res = await moveTicket(ticketId, techId, day);
      setError(res?.error);
    });
  };

  const Card = ({ t }: { t: CalTicket }) => (
    <div
      draggable={canEdit && t.status !== "done"}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
      onClick={(e) => { if (canEdit) { e.stopPropagation(); setPicked(picked === t.id ? undefined : t.id); } }}
      className={`rounded-lg border px-2 py-1.5 text-[13px] break-words shadow-xs ${statusStyle[t.status]} ${canEdit ? "cursor-grab active:cursor-grabbing" : ""} ${picked === t.id ? "ring-2 ring-primary" : ""}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="font-mono text-[13px] font-semibold">{t.scheduled_start ? fmtTime(t.scheduled_start) : t.code}</span>
        <span className={`w-2 h-2 rounded-full border ${priorityStyle[t.priority]}`} title={`Ưu tiên: ${priorityLabel[t.priority]}`} />
      </div>
      <Link href={`/phieu/${t.id}`} onClick={(e) => e.stopPropagation()} className="block font-medium leading-snug mt-0.5 text-fg hover:underline">{t.title || "—"}</Link>
      <p className="text-[13px] font-semibold">{statusLabel[t.status]}</p>
    </div>
  );

  return (
    <div className={pending ? "opacity-70 pointer-events-none" : ""}>
      {error && <p className="text-sm text-danger bg-danger-soft border border-danger/30 rounded-lg px-3 py-2 mb-3" role="alert">{error}</p>}
      {canEdit && picked && view === "ktv" && <p className="hidden md:block text-sm text-primary-strong bg-primary-soft rounded-lg px-3 py-2 mb-3">Bấm vào ô (kỹ thuật viên, ngày) để chuyển phiếu đã chọn.</p>}

      {/* Chú thích màu theo trạng thái (đã hủy không hiện trên lịch) */}
      {/* Điện thoại: lưới 3 cột (3+2, không chip lẻ, không vuốt); màn rộng: 1 hàng */}
      <div className="grid grid-cols-3 gap-1.5 mb-3 sm:flex sm:flex-wrap" aria-label="Chú thích màu">
        {(Object.keys(statusLabel) as TicketStatus[]).filter((k) => k !== "cancelled").map((k) => (
          <span key={k} className={`inline-flex items-center justify-center text-center leading-tight px-1.5 sm:px-2 py-0.5 rounded-md border text-[12px] sm:text-[13px] font-medium ${statusStyle[k]}`}>{statusLabel[k]}</span>
        ))}
      </div>

      {months.length > 0 && (
        <div className={`mb-4 ${kieu === "thang" ? "" : `grid gap-3 ${kieu === "quy" ? "md:grid-cols-3" : "grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"}`}`}>
          {months.map((m) => <Month key={m} first={m} mini={kieu !== "thang"} />)}
        </div>
      )}
      {months.length > 0 && kieu !== "thang" && <h2 className="font-semibold mb-2">Danh sách lịch hẹn</h2>}

      {/* Kho phiếu chưa lên lịch chỉ ở xem tuần (nơi kéo thả được) */}
      {canEdit && !long && view === "ktv" && (
        <section className="card p-3 mb-4">
          <h2 className="text-sm font-semibold mb-2">Chưa lên lịch ({unscheduled.length}) <span className="font-normal text-muted hidden md:inline">· kéo vào lịch để phân công</span></h2>
          {unscheduled.length ? (
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {unscheduled.map((t) => <div key={t.id} className="w-44 shrink-0"><Card t={t} /></div>)}
            </div>
          ) : <p className="text-[13px] text-muted">Tất cả phiếu đang mở đã có lịch.</p>}
        </section>
      )}

      {!long && view === "gio" && <TimeGrid />}
      <div className={`card overflow-x-auto hidden ${long || view === "gio" ? "" : "md:block"}`}>
        <table className="w-full min-w-[900px] table-fixed text-sm">
          <thead className="bg-soft border-b border-line">
            <tr>
              <th className="w-36 px-3 py-2.5 text-left text-[13px] font-semibold uppercase text-muted sticky left-0 bg-soft">Kỹ thuật viên</th>
              {days.map((d) => {
                const date = new Date(`${d}T00:00:00Z`);
                return (
                  <th key={d} className={`px-2 py-2.5 text-left text-[13px] font-semibold ${d === today ? "text-primary" : "text-muted"}`}>
                    {weekday[date.getUTCDay()]} <span className="font-mono">{d.slice(8)}/{d.slice(5, 7)}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {techs.map((p) => (
              <tr key={p.id} className="align-top">
                <td className="px-3 py-2 font-medium break-words sticky left-0 bg-surface">{p.full_name || "—"}</td>
                {days.map((d) => (
                  <td
                    key={d}
                    onDragOver={(e) => canEdit && e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); drop(e.dataTransfer.getData("text/plain"), p.id, d); }}
                    onClick={() => picked && drop(picked, p.id, d)}
                    className={`px-1.5 py-1.5 h-24 border-l border-line ${d === today ? "bg-primary-soft/30" : ""} ${picked ? "hover:bg-primary-soft/60 cursor-pointer" : ""}`}
                  >
                    <div className="space-y-1.5">
                      {tickets.filter((t) => t.technician_id === p.id && t.scheduled_start && dayKey(t.scheduled_start) === d).map((t) => <Card key={t.id} t={t} />)}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Điện thoại (hoặc kỳ dài): danh sách theo ngày, không cần kéo ngang */}
      <div className={`space-y-3 ${long && kieu !== "thang" ? "md:grid md:grid-cols-2 xl:grid-cols-3 md:gap-3 md:space-y-0 md:items-start" : "md:hidden"}`}>
        {long && !tickets.some((t) => techs.some((p) => p.id === t.technician_id)) && <p className="card p-4 text-sm text-muted md:col-span-full">Không có lịch hẹn nào trong khoảng thời gian này.</p>}
        {days.map((d) => {
          const date = new Date(`${d}T00:00:00Z`);
          const list = tickets.filter((t) => t.scheduled_start && dayKey(t.scheduled_start) === d && techs.some((p) => p.id === t.technician_id))
            .sort((a, b) => a.scheduled_start!.localeCompare(b.scheduled_start!));
          if (long && !list.length) return null;
          return (
            <section key={d} className={`card p-3 ${d === today ? "border-primary ring-1 ring-primary/30" : ""}`}>
              <h3 className={`text-sm font-semibold mb-2 ${d === today ? "text-primary" : ""}`}>
                {weekday[date.getUTCDay()] === "CN" ? "Chủ nhật" : `Thứ ${date.getUTCDay() + 1}`} · {d.slice(8)}/{d.slice(5, 7)}{long && `/${d.slice(0, 4)}`}{d === today && " · Hôm nay"}
              </h3>
              {list.length ? (
                <ul className="space-y-2">
                  {list.map((t) => (
                    <li key={t.id}>
                      <Link href={`/phieu/${t.id}`} className={`flex gap-3 rounded-lg border p-2.5 ${statusStyle[t.status]}`}>
                        <span className="font-mono text-[13px] font-semibold w-12 shrink-0 pt-0.5">{fmtTime(t.scheduled_start)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-medium break-words text-fg">{t.title || "—"}</span>
                          <span className="block text-[13px] text-muted break-words">{techs.find((p) => p.id === t.technician_id)?.full_name || "—"} · <b className="font-semibold">{statusLabel[t.status]}</b></span>
                        </span>
                        <span className={`w-2 h-2 rounded-full border mt-1.5 shrink-0 ${priorityStyle[t.priority]}`} title={`Ưu tiên: ${priorityLabel[t.priority]}`} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-[13px] text-subtle">Không có lịch trong ngày này.</p>}
            </section>
          );
        })}
        {canEdit && !long && <p className="text-[13px] text-center text-muted">Phân công, dời lịch bằng kéo thả trên máy tính, hoặc sửa giờ trong từng phiếu.</p>}
      </div>
    </div>
  );
}
