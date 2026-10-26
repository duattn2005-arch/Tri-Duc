"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { dayKey, fmtTime } from "@/lib/format";
import { priorityStyle, statusLabel, type Priority, type TicketStatus } from "@/lib/types";
import { moveTicket } from "./actions";

export type CalTicket = { id: string; code: string; title: string; status: TicketStatus; priority: Priority; technician_id: string | null; scheduled_start: string | null };

const weekday = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export function Calendar({ days, techs, tickets, unscheduled, canEdit }: { days: string[]; techs: { id: string; full_name: string }[]; tickets: CalTicket[]; unscheduled: CalTicket[]; canEdit: boolean }) {
  // Chọn bằng chạm (điện thoại) hoặc kéo thả (máy tính)
  const [picked, setPicked] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const today = dayKey(new Date());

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
      draggable={canEdit}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
      onClick={(e) => { if (canEdit) { e.stopPropagation(); setPicked(picked === t.id ? undefined : t.id); } }}
      className={`rounded-lg border px-2 py-1.5 text-xs bg-white shadow-xs ${canEdit ? "cursor-grab active:cursor-grabbing" : ""} ${picked === t.id ? "ring-2 ring-[#0e7c86]" : ""} ${t.status === "done" ? "opacity-60" : ""}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="font-mono text-[10px] text-[#0e7c86]">{t.scheduled_start ? fmtTime(t.scheduled_start) : t.code}</span>
        <span className={`w-2 h-2 rounded-full border ${priorityStyle[t.priority]}`} />
      </div>
      <Link href={`/phieu/${t.id}`} onClick={(e) => e.stopPropagation()} className="block font-medium leading-snug mt-0.5 hover:text-[#0e7c86] line-clamp-2">{t.title}</Link>
      <p className="text-[10px] text-[#64748b]">{statusLabel[t.status]}</p>
    </div>
  );

  return (
    <div className={pending ? "opacity-70 pointer-events-none" : ""}>
      {error && <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 mb-3" role="alert">{error}</p>}
      {canEdit && picked && <p className="text-sm text-[#00626a] bg-[#ddfbff] rounded-lg px-3 py-2 mb-3">Chạm vào ô (KTV, ngày) để chuyển phiếu đã chọn.</p>}

      {canEdit && (
        <section className="card p-3 mb-4">
          <h2 className="text-sm font-semibold mb-2">Chưa lên lịch ({unscheduled.length}) <span className="font-normal text-[#64748b] hidden md:inline">· kéo vào lịch để phân công</span></h2>
          {unscheduled.length ? (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {unscheduled.map((t) => <div key={t.id} className="w-44 shrink-0"><Card t={t} /></div>)}
            </div>
          ) : <p className="text-xs text-[#64748b]">Tất cả phiếu đang mở đã có lịch.</p>}
        </section>
      )}

      <div className="card overflow-x-auto hidden md:block">
        <table className="w-full min-w-[900px] table-fixed text-sm">
          <thead className="bg-[#f8fafc] border-b border-[#e2e8f0]">
            <tr>
              <th className="w-36 px-3 py-2.5 text-left text-[11px] font-semibold uppercase text-[#505f76] sticky left-0 bg-[#f8fafc]">Kỹ thuật viên</th>
              {days.map((d) => {
                const date = new Date(`${d}T00:00:00Z`);
                return (
                  <th key={d} className={`px-2 py-2.5 text-left text-[11px] font-semibold ${d === today ? "text-[#0e7c86]" : "text-[#505f76]"}`}>
                    {weekday[date.getUTCDay()]} <span className="font-mono">{d.slice(8)}/{d.slice(5, 7)}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f5f9]">
            {techs.map((p) => (
              <tr key={p.id} className="align-top">
                <td className="px-3 py-2 font-medium sticky left-0 bg-white">{p.full_name}</td>
                {days.map((d) => (
                  <td
                    key={d}
                    onDragOver={(e) => canEdit && e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); drop(e.dataTransfer.getData("text/plain"), p.id, d); }}
                    onClick={() => picked && drop(picked, p.id, d)}
                    className={`px-1.5 py-1.5 h-24 border-l border-[#f1f5f9] ${d === today ? "bg-[#ddfbff]/30" : ""} ${picked ? "hover:bg-[#ddfbff]/60 cursor-pointer" : ""}`}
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

      {/* Điện thoại: danh sách theo ngày, không cần kéo ngang */}
      <div className="md:hidden space-y-3">
        {days.map((d) => {
          const date = new Date(`${d}T00:00:00Z`);
          const list = tickets.filter((t) => t.scheduled_start && dayKey(t.scheduled_start) === d && techs.some((p) => p.id === t.technician_id))
            .sort((a, b) => a.scheduled_start!.localeCompare(b.scheduled_start!));
          return (
            <section key={d} className={`card p-3 ${d === today ? "border-[#0e7c86] ring-1 ring-[#0e7c86]/30" : ""}`}>
              <h3 className={`text-sm font-semibold mb-2 ${d === today ? "text-[#0e7c86]" : ""}`}>
                {weekday[date.getUTCDay()] === "CN" ? "Chủ nhật" : `Thứ ${date.getUTCDay() + 1}`} · {d.slice(8)}/{d.slice(5, 7)}{d === today && " · Hôm nay"}
              </h3>
              {list.length ? (
                <ul className="space-y-2">
                  {list.map((t) => (
                    <li key={t.id}>
                      <Link href={`/phieu/${t.id}`} className="flex gap-3 rounded-lg border border-[#e2e8f0] p-2.5">
                        <span className="font-mono text-xs text-[#0e7c86] w-11 shrink-0 pt-0.5">{fmtTime(t.scheduled_start)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium truncate">{t.title}</span>
                          <span className="block text-xs text-[#64748b]">{techs.find((p) => p.id === t.technician_id)?.full_name} · {statusLabel[t.status]}</span>
                        </span>
                        <span className={`w-2 h-2 rounded-full border mt-1.5 shrink-0 ${priorityStyle[t.priority]}`} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-xs text-[#94a3b8]">Không có lịch</p>}
            </section>
          );
        })}
        {canEdit && <p className="text-xs text-center text-[#64748b]">Phân công, dời lịch bằng kéo thả trên máy tính, hoặc sửa giờ trong từng phiếu.</p>}
      </div>
    </div>
  );
}
