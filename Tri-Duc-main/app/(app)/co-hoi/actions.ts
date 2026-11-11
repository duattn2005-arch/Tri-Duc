"use server";

import { revalidatePath } from "next/cache";
import { isSalesLead, requireRole } from "@/lib/auth";
import { must, run, str } from "@/lib/action";
import { activityKindLabel } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { needLabel, stageLabel } from "./labels";

const SELL = ["admin", "sales_manager", "sales"] as const;

// Thêm/sửa cơ hội (RLS opp_*: NVKD chỉ tạo/sửa cơ hội của mình; trưởng bộ phận giao cho người khác)
export async function saveOpportunity(id: string | null, fd: FormData) {
  return run(async () => {
    const me = await requireRole(...SELL);
    const name = str(fd, "name"), customer_id = str(fd, "customer_id");
    if (!name) throw new Error("Nhập tên cơ hội");
    if (!customer_id) throw new Error("Chọn khách hàng");
    const need = String(fd.get("need") ?? "mua_sam");
    if (!(need in needLabel)) throw new Error("Nhu cầu không hợp lệ");
    const value = Number(String(fd.get("expected_value") ?? "").replace(/\D/g, "") || 0);
    if (!Number.isFinite(value) || value >= 1e15) throw new Error("Giá trị dự kiến không hợp lệ");
    const row = {
      name, customer_id, need, expected_value: value, expected_close: str(fd, "expected_close"), note: str(fd, "note"),
      updated_at: new Date().toISOString(),
      ...(isSalesLead(me.role) ? { owner_id: str(fd, "owner_id") ?? me.id } : {}),
    };
    const supabase = await createClient();
    if (id) {
      const done = must(await supabase.from("sales_opportunities").update(row).eq("id", id).select("id"));
      if (!done?.length) throw new Error("Bạn không có quyền sửa cơ hội này");
    } else must(await supabase.from("sales_opportunities").insert({ owner_id: me.id, ...row, created_by: me.id }));
    revalidatePath("/co-hoi");
    if (id) revalidatePath(`/co-hoi/${id}`);
  });
}

// Đổi trạng thái + ghi lịch sử cập nhật (kind 'cap_nhat')
export async function setStage(id: string, fd: FormData) {
  return run(async () => {
    const me = await requireRole(...SELL);
    const stage = String(fd.get("stage"));
    if (!(stage in stageLabel)) throw new Error("Trạng thái không hợp lệ");
    const supabase = await createClient();
    const cur = must(await supabase.from("sales_opportunities").select("stage").eq("id", id).maybeSingle());
    if (!cur) throw new Error("Không tìm thấy cơ hội");
    if (cur.stage === stage) throw new Error("Cơ hội đã ở trạng thái này");
    const done = must(await supabase.from("sales_opportunities").update({ stage, updated_at: new Date().toISOString() }).eq("id", id).select("id"));
    if (!done?.length) throw new Error("Bạn không có quyền sửa cơ hội này");
    const note = str(fd, "note");
    must(await supabase.from("sales_activities").insert({
      opportunity_id: id, kind: "cap_nhat", created_by: me.id,
      content: `${stageLabel[cur.stage] ?? cur.stage} → ${stageLabel[stage]}${note ? `: ${note}` : ""}`,
    }));
    revalidatePath("/co-hoi");
    revalidatePath(`/co-hoi/${id}`);
  });
}

// Ghi chú / lịch sử liên hệ cho cơ hội
export async function addOppNote(id: string, fd: FormData) {
  return run(async () => {
    const me = await requireRole(...SELL);
    const content = str(fd, "content");
    if (!content) throw new Error("Nhập nội dung");
    const kind = String(fd.get("kind") ?? "ghi_chu");
    if (!(kind in activityKindLabel)) throw new Error("Loại hoạt động không hợp lệ");
    const supabase = await createClient();
    must(await supabase.from("sales_activities").insert({ opportunity_id: id, kind, content, created_by: me.id }));
    revalidatePath(`/co-hoi/${id}`);
  });
}
