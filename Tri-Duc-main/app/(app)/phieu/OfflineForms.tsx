"use client";

import { ActionForm, type ActionResult } from "@/components/forms";
import { toast } from "@/components/Toaster";
import { fromLocalInput } from "@/lib/format";
import { enqueue, ticketFieldsFromForm } from "@/lib/offline/queue";

const saved = "Đã lưu trên máy, sẽ đồng bộ khi có mạng";

// Online: chạy server action như cũ. Mất mạng (hoặc fetch lỗi mạng): đưa vào hàng đợi
export async function viaQueue(online: () => Promise<ActionResult>, offline: () => Promise<unknown>): Promise<ActionResult> {
  try {
    if (navigator.onLine) return await online();
  } catch (e) {
    if (!(e instanceof TypeError)) throw e;
  }
  try { await offline(); } catch (e) { return { error: e instanceof Error ? e.message : "Có lỗi xảy ra" }; }
  toast(saved);
}

type Action<A extends unknown[]> = (...a: A) => Promise<ActionResult>;
type FormProps = { children: React.ReactNode; submit?: string; done?: string; className?: string; resetOnSuccess?: boolean };

export function CreateTicketForm({ action, ...p }: FormProps & { action: Action<[FormData]> }) {
  return <ActionForm {...p} action={(fd) => viaQueue(() => action(fd), () => { const id = crypto.randomUUID(); return enqueue("ticket.create", id, { ...ticketFieldsFromForm(fd, fromLocalInput), id }); })} />;
}

// base = giá trị các trường lúc mở form, để server gộp khi có người khác cùng sửa
export function EditTicketForm({ action, id, base, ...p }: FormProps & { action: Action<[FormData]>; id: string; base: Record<string, unknown> }) {
  return <ActionForm {...p} action={(fd) => viaQueue(() => action(fd), () => enqueue("ticket.update", id, ticketFieldsFromForm(fd, fromLocalInput), base))} />;
}

export function StatusForm({ action, id, ...p }: FormProps & { action: Action<[FormData]>; id: string }) {
  return <ActionForm {...p} action={(fd) => viaQueue(() => action(fd), () => enqueue("ticket.status", id, { status: String(fd.get("status")), result_note: String(fd.get("result_note") ?? "").trim() || null }))} />;
}

export function PartForm({ action, id, ...p }: FormProps & { action: Action<[FormData]>; id: string }) {
  return (
    <ActionForm {...p} action={(fd) => viaQueue(() => action(fd), () => {
      const name = String(fd.get("name") ?? "").trim();
      const quantity = Number(fd.get("quantity") || 1);
      if (!name) throw new Error("Nhập tên linh kiện");
      if (!(quantity > 0)) throw new Error("Số lượng phải lớn hơn 0");
      return enqueue("part.add", id, { id: crypto.randomUUID(), name, quantity, note: String(fd.get("note") ?? "").trim() || null });
    })} />
  );
}

