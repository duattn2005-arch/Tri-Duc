"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { must, run } from "@/lib/action";
import { toLocalInput } from "@/lib/format";

// Kéo phiếu sang ô (KTV, ngày): giữ giờ bắt đầu và thời lượng cũ, mặc định 08:00 trong 2 giờ
export async function moveTicket(id: string, technicianId: string, day: string) {
  return run(async () => {
    await requireRole("admin", "manager");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Ngày không hợp lệ");
    const supabase = await createClient();
    const t = must(await supabase.from("tickets").select("scheduled_start, scheduled_end, status").eq("id", id).maybeSingle());
    if (!t) throw new Error("Không tìm thấy phiếu");
    if (t.status === "done" || t.status === "cancelled") throw new Error("Phiếu đã đóng, không thể dời lịch");
    const time = t.scheduled_start ? toLocalInput(t.scheduled_start).slice(11) : "08:00";
    const duration = t.scheduled_start && t.scheduled_end ? +new Date(t.scheduled_end) - +new Date(t.scheduled_start) : 2 * 36e5;
    const start = new Date(`${day}T${time}:00+07:00`);
    must(await supabase.from("tickets").update({
      technician_id: technicianId,
      scheduled_start: start.toISOString(),
      scheduled_end: new Date(+start + duration).toISOString(),
    }).eq("id", id));
    revalidatePath("/lich");
    revalidatePath("/phieu");
    revalidatePath("/");
  });
}
