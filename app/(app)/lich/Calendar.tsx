"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Clock } from "lucide-react";
import { dayKey, fmtTime } from "@/lib/format";
import { priorityLabel, priorityStyle, statusDot, statusLabel, statusStyle, type Priority, type TicketStatus } from "@/lib/types";
import { moveTicket } from "./actions";

export type CalTicket = { id: string; code: string; title: string; status: TicketStatus; priority: Priority; technician_id: string | null; scheduled_start: string | null; scheduled_end?: string | null; devices?: { location: string | null } | null; customers?: { name: string } | null };

const weekday = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const monHead = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
export type Kieu = "tuan" | "thang" | "quy" | "nam" | "khoang";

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

export function Calendar({ days, techs, tickets, unscheduled, canEdit, kieu = days.length > 7 ? "khoang" : "tuan", view = "gio" }: { days: string[]; techs: { id: string; full_name: string }[]; tickets: CalTicket[]; unscheduled: CalTicket[]; canEdit: boolean; kieu?: Kieu; view?: "gio" | "ktv" }) {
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

  // Vạch "bây giờ" trên lưới giờ: chỉ tính phía trình duyệt (tránh lệch khi hydrate)
  const [nowMin, setNowMin] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNowMin(toMin(new Date().toISOString()));
    tick();
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, []);

  // Lưới giờ (máy tính, xem tuần): cột = ngày, hàng = giờ, thẻ phiếu dài theo giờ bắt đầu → kết thúc
  const TimeGrid = () => {
    const perDay = days.map((d) => {
      const list = tickets
        .filter((t) => t.scheduled_start && dayKey(t.scheduled_start) === d && techs.some((p) => p.id === t.technician_id))
        .map((t) => {
          const st = toMin(t.scheduled_start!);
          let en = !t.scheduled_end ? st + 120 : dayKey(t.scheduled_end) === d ? toMin(t.scheduled_end) : 24 * 60;
          if (en <= st) en = st + 60;
          return { t, st, en };
        })
        .sort((a, b) => a.st - b.st || b.en - a.en);
      // Phiếu trùng giờ chia làn cạnh nhau
      const lanes: number[] = [];
      const placed = list.map((x) => {
        let lane = lanes.findIndex((end) => end <= x.st);
        if (lane < 0) { lane = lanes.length; lanes.push(x.en); } else lanes[lane] = x.en;
        return { ...x, lane };
      });
      return placed.map((x) => ({ ...x, cols: 1 + Math.max(...placed.filter((y) => y.st < x.en && x.st < y.en).map((y) => y.lane)) }));
    });
    const all = perDay.flat();
    const h0 = Math.min(7, ...all.map((x) => Math.floor(x.st / 60)));
    const h1 = Math.max(18, ...all.map((x) => Math.ceil(x.en / 60)));
    const H = 84; // px mỗi giờ
    const cols = { gridTemplateColumns: `60px repeat(${days.length}, minmax(0, 1fr))` };
    const hours = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
    return (
      <div className="card overflow-hidden hidden md:block">
        <div className="grid bg-soft/70 border-b border-line" style={cols}>
          <span />
          {days.map((d) => {
            const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
            return (
              <div key={d} className={`px-2 py-2.5 text-center text-[13px] border-l border-line ${d === today ? "text-primary font-bold" : "text-fg font-semibold"}`}>
                {wd === 0 ? "Chủ nhật" : `Thứ ${wd + 1}`} <span className={`font-normal ${d === today ? "" : "text-muted"}`}>({d.slice(8)}/{d.slice(5, 7)})</span>
              </div>
            );
          })}
        </div>
        <div className="grid" style={cols}>
          <div>{hours.map((h) => <div key={h} style={{ height: H }} className="pr-2 text-right text-xs font-mono text-muted -translate-y-2 first:translate-y-0">{String(h).padStart(2, "0")}:00</div>)}</div>
          {days.map((d, di) => (
            <div key={d} className={`relative border-l border-line ${d === today ? "bg-primary-soft/25" : ""}`}
              style={{ height: hours.length * H, backgroundImage: `repeating-linear-gradient(to bottom, var(--c-line) 0 1px, transparent 1px ${H}px)` }}>
              {perDay[di].map(({ t, st, en, lane, cols: n }) => {
                const h = Math.max(((en - st) / 60) * H - 3, 44);
                // Thẻ ngắn hoặc bị chia làn: chỉ tên + giờ cho đỡ rối (đủ thông tin ở tooltip và trong phiếu)
                const compact = h < 110 || n > 1;
                const full = !compact && h >= 200; // đủ chỗ cho mã, nơi, trạng thái, "Xem phiếu"
                return (
                <Link key={t.id} href={`/phieu/${t.id}`} title={`${t.title} · ${t.code} · ${techs.find((p) => p.id === t.technician_id)?.full_name ?? ""} · ${fmtTime(t.scheduled_start)} → ${t.scheduled_end ? fmtTime(t.scheduled_end) : ""}`}
                  style={{ top: ((st - h0 * 60) / 60) * H + 1, height: h, left: `calc(${(lane / n) * 100}% + 3px)`, width: `calc(${100 / n}% - 6px)` }}
                  className={`absolute overflow-hidden rounded-md border border-l-[3px] px-2 py-1.5 text-xs leading-[1.45] text-fg flex flex-col hover:shadow-md hover:z-10 transition ${statusStyle[t.status]} ${statusBorder[t.status]}`}>
                  {/* Như thời khóa biểu: tên (mã) → các dòng có nhãn → giờ → gạch đứt → xem phiếu */}
                  <p className={`font-semibold text-fg ${compact ? "line-clamp-2" : ""}`}>{t.title || "—"}{full && <span className="font-normal text-muted"> ({t.code})</span>}</p>
                  {!compact && <p className="text-fg"><b className="font-semibold">KTV:</b> {techs.find((p) => p.id === t.technician_id)?.full_name ?? "—"}</p>}
                  {!compact && h >= 150 && (t.devices?.location || t.customers?.name) && <p className="text-fg"><b className="font-semibold">Nơi:</b> {[t.devices?.location, t.customers?.name].filter(Boolean).join(" – ")}</p>}
                  {full && <>
                    <p className="text-fg"><b className="font-semibold">Trạng thái:</b> {statusLabel[t.status]}</p>
                  </>}
                  <p className="font-semibold text-fg flex items-center gap-1 whitespace-nowrap mt-0.5"><Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />{fmtTime(t.scheduled_start)}{n === 1 && <> → {t.scheduled_end ? fmtTime(t.scheduled_end) : "—"}</>}</p>
                  {full && <p className="mt-auto pt-1.5 border-t border-dashed border-current/30 text-center italic text-muted">Xem phiếu</p>}
                </Link>
                );
              })}
              {d === today && nowMin != null && nowMin >= h0 * 60 && nowMin <= h1 * 60 && (
                <div className="absolute inset-x-0 z-20 pointer-events-none" style={{ top: ((nowMin - h0 * 60) / 60) * H }}>
                  <div className="h-0.5 bg-danger relative"><span className="absolute -left-1 -top-1 w-2.5 h-2.5 rounded-full bg-danger" /></div>
                </div>
              )}
            </div>
          ))}
        </div>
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
