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
  new: "bg-slate-400", assigned: "bg-primary", in_progress: "bg-sky-500", waiting_parts: "bg-amber-500", done: "bg-emerald-500", cancelled: "bg-slate-300",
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
      toast(res?.error ?? `${t.code} → ${statusLabel[to]}`, !!res?.error);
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
            onDragLeave={() => setOver(undefined)}
            onDrop={(e) => { e.preventDefault(); setOver(undefined); move(e.dataTransfer.getData("text/plain"), c); }}
            className={`rounded-xl p-2 min-h-40 transition-colors ${over === c ? "bg-primary-soft ring-2 ring-primary/40" : "bg-soft"}`}
          >
            <h3 className="flex items-center gap-2 px-1.5 py-1 text-xs font-semibold text-muted uppercase tracking-wide">
              <span className={`w-2 h-2 rounded-full ${bar[c]}`} />{statusLabel[c]}<span className="ml-auto text-subtle">{list.length}</span>
            </h3>
            <div className="space-y-2 mt-1">
              {list.map((t) => (
                <div key={t.id} draggable={canDrag} onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                  className={`card p-2.5 text-sm ${canDrag ? "cursor-grab active:cursor-grabbing" : ""}`}>
                  <Link href={`/phieu/${t.id}`} className="block hover:text-primary">
                    <span className="font-mono text-[10px] text-primary">{t.code}</span>
                    <p className="font-medium leading-snug line-clamp-2">{t.title}</p>
                  </Link>
                  <div className="mt-1.5 space-y-0.5 text-xs text-muted">
                    <p className="flex items-center gap-1.5 truncate"><Cpu className="w-3.5 h-3.5 shrink-0" />{t.devices?.name ?? "—"}</p>
                    <p className="flex items-center gap-1.5 truncate"><UserRound className="w-3.5 h-3.5 shrink-0" />{t.technician?.full_name ?? "Chưa phân công"}</p>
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
