"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { dayKey, fmtTime } from "@/lib/format";
import { priorityLabel, priorityStyle, statusLabel, statusStyle, type Priority, type TicketStatus } from "@/lib/types";
import { moveTicket } from "./actions";

export type CalTicket = { id: string; code: string; title: string; status: TicketStatus; priority: Priority; technician_id: string | null; scheduled_start: string | null };

const weekday = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export function Calendar({ days, techs, tickets, unscheduled, canEdit }: { days: string[]; techs: { id: string; full_name: string }[]; tickets: CalTicket[]; unscheduled: CalTicket[]; canEdit: boolean }) {
  // Chọn bằng chạm (điện thoại) hoặc kéo thả (máy tính)
  const [picked, setPicked] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const today = dayKey(new Date());
  // Kỳ dài hơn 1 tuần (tháng/quý/năm/khoảng ngày): danh sách theo ngày, chỉ các ngày có lịch
  const long = days.length > 7;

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
      {canEdit && picked && <p className="hidden md:block text-sm text-primary-strong bg-primary-soft rounded-lg px-3 py-2 mb-3">Bấm vào ô (kỹ thuật viên, ngày) để chuyển phiếu đã chọn.</p>}

      {/* Chú thích màu theo trạng thái (đã hủy không hiện trên lịch) */}
      <div className="flex flex-wrap gap-1.5 mb-3" aria-label="Chú thích màu">
        {(Object.keys(statusLabel) as TicketStatus[]).filter((k) => k !== "cancelled").map((k) => (
          <span key={k} className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[13px] font-medium ${statusStyle[k]}`}>{statusLabel[k]}</span>
        ))}
      </div>

      {canEdit && (
        <section className="card p-3 mb-4">
          <h2 className="text-sm font-semibold mb-2">Chưa lên lịch ({unscheduled.length}) <span className="font-normal text-muted hidden md:inline">· kéo vào lịch để phân công</span></h2>
          {unscheduled.length ? (
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {unscheduled.map((t) => <div key={t.id} className="w-44 shrink-0"><Card t={t} /></div>)}
            </div>
          ) : <p className="text-[13px] text-muted">Tất cả phiếu đang mở đã có lịch.</p>}
        </section>
      )}

      <div className={`card overflow-x-auto hidden ${long ? "" : "md:block"}`}>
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
      <div className={`space-y-3 ${long ? "md:grid md:grid-cols-2 xl:grid-cols-3 md:gap-3 md:space-y-0 md:items-start" : "md:hidden"}`}>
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
        {canEdit && <p className={`text-[13px] text-center text-muted ${long ? "md:col-span-full" : ""}`}>Phân công, dời lịch bằng kéo thả trên máy tính, hoặc sửa giờ trong từng phiếu.</p>}
      </div>
    </div>
  );
}
