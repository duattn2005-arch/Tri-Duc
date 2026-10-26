"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Cpu, UserRound } from "lucide-react";
import { PriorityBadge } from "@/components/ui";
import { toast } from "@/components/Toaster";
import { statusLabel, type Ticket, type TicketStatus } from "@/lib/types";
import { setStatus } from "./actions";

const cols: TicketStatus[] = ["new", "assigned", "in_progress", "waiting_parts", "done"];
const bar: Record<TicketStatus, string> = {
  new: "bg-slate-400", assigned: "bg-primary", in_progress: "bg-violet-500", waiting_parts: "bg-amber-500", done: "bg-emerald-500", cancelled: "bg-slate-300",
};

// Kanban máy tính: quản lý kéo thẻ sang cột khác để đổi trạng thái (database vẫn kiểm luồng nghiệp vụ)
export function Kanban({ tickets, canDrag }: { tickets: Ticket[]; canDrag: boolean }) {
  const [over, setOver] = useState<TicketStatus>();
  const [pending, start] = useTransition();
  const move = (id: string, to: TicketStatus) => {
    const t = tickets.find((x) => x.id === id);
    if (!t || t.status === to) return;
    start(async () => {
      const res = await setStatus(id, to);
      toast(res?.error ?? `Đã chuyển ${t.code} sang “${statusLabel[to]}”`, !!res?.error);
    });
  };

  return (
    <div className={`grid grid-cols-5 gap-3 items-start ${pending ? "opacity-70" : ""}`}>
      {cols.map((c) => {
        const list = tickets.filter((t) => t.status === c);
        return (
          <section
            key={c}
            onDragOver={(e) => { if (canDrag) { e.preventDefault(); setOver(c); } }}
            // bỏ qua dragleave khi chỉ rê vào thẻ con, tránh nhấp nháy viền
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(undefined); }}
            onDrop={(e) => { e.preventDefault(); setOver(undefined); if (canDrag) move(e.dataTransfer.getData("text/plain"), c); }}
            className={`rounded-xl p-2 min-h-40 transition-colors ${over === c ? "bg-primary-soft ring-2 ring-primary/40" : "bg-soft"}`}
          >
            <h3 className="flex items-center gap-2 px-1.5 py-1 text-[13px] font-semibold text-muted">
              <span className={`w-2 h-2 rounded-full ${bar[c]}`} />{statusLabel[c]}<span className="ml-auto text-subtle">{list.length}</span>
            </h3>
            <div className="space-y-2 mt-1">
              {list.map((t) => (
                <div key={t.id} draggable={canDrag} onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                  className={`card p-2.5 text-sm min-w-0 ${canDrag ? "cursor-grab active:cursor-grabbing" : ""}`}>
                  <Link href={`/phieu/${t.id}`} className="block hover:text-primary">
                    <span className="font-mono text-[13px] text-primary">{t.code}</span>
                    <p className="font-medium leading-snug break-words">{t.title}</p>
                  </Link>
                  <div className="mt-1.5 space-y-0.5 text-[13px] text-muted">
                    <p className="flex items-start gap-1.5 break-words"><Cpu className="w-3.5 h-3.5 shrink-0 mt-0.5" /><span className="min-w-0">{t.devices?.name ?? "—"}</span></p>
                    <p className="flex items-start gap-1.5 break-words"><UserRound className="w-3.5 h-3.5 shrink-0 mt-0.5" /><span className="min-w-0">{t.technician?.full_name ?? "Chưa phân công"}</span></p>
                  </div>
                  {t.priority !== "normal" && <div className="mt-1.5"><PriorityBadge p={t.priority} /></div>}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
