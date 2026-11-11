"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { must, run, str } from "@/lib/action";
import { fromLocalInput } from "@/lib/format";
import { scopeLabel, type ScanScope } from "@/lib/types";

export async function createPermission(fd: FormData) {
  return run(async () => {
    await requireRole("admin", "manager");
    const scope = String(fd.get("scope")) as ScanScope;
    if (!(scope in scopeLabel)) throw new Error("Phạm vi không hợp lệ");
    const technician_id = str(fd, "technician_id");
    const target = str(fd, `${scope}_id`);
    if (!technician_id) throw new Error("Chọn kỹ thuật viên");
    if (!target) throw new Error(`Chọn ${scopeLabel[scope].toLowerCase()}`);
    const valid_from = fromLocalInput(str(fd, "valid_from")) ?? new Date().toISOString();
    const valid_to = fromLocalInput(str(fd, "valid_to"));
    if (!valid_to || valid_to <= valid_from) throw new Error("Thời hạn kết thúc phải sau thời điểm bắt đầu");
    const supabase = await createClient();
    must(await supabase.from("scan_permissions").insert({
      technician_id, scope, [`${scope}_id`]: target, valid_from, valid_to, note: str(fd, "note"),
    }));
    revalidatePath("/phan-quyen");
  });
}

// Thu hồi: kết thúc hiệu lực ngay, giữ lại lịch sử
export async function revokePermission(id: string) {
  return run(async () => {
    await requireRole("admin", "manager");
    const supabase = await createClient();
    const now = new Date();
    // Quyền chưa tới hiệu lực: kéo valid_from về trước, tránh vi phạm check (valid_to > valid_from)
    must(await supabase.from("scan_permissions").update({ valid_from: new Date(+now - 1000).toISOString(), valid_to: now.toISOString() }).eq("id", id).gt("valid_from", now.toISOString()));
    must(await supabase.from("scan_permissions").update({ valid_to: now.toISOString() }).eq("id", id).gt("valid_to", now.toISOString()));
    revalidatePath("/phan-quyen");
  });
}

export async function deletePermission(id: string) {
  return run(async () => {
    await requireRole("admin", "manager");
    const supabase = await createClient();
    must(await supabase.from("scan_permissions").delete().eq("id", id));
    revalidatePath("/phan-quyen");
  });
}
