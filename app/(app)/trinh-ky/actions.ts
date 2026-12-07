"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { must, run, str } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";

// Trình ký: tạo hồ sơ (DB tự đặt người lập, bước 1, báo người duyệt đầu); duyệt/từ chối/rút/ý kiến qua hàm sign_action
export async function createSign(fd: FormData) {
  let id = "";
  const res = await run(async () => {
    const approvers = [1, 2, 3, 4, 5].map((i) => String(fd.get(`ap${i}`) ?? "")).filter(Boolean);
    if (!approvers.length) throw new Error("Chọn ít nhất 1 người duyệt");
    if (new Set(approvers).size !== approvers.length) throw new Error("Một người không được duyệt 2 lần");
    const amount = String(fd.get("amount") ?? "").replace(/\D/g, "");
    const supabase = await createClient();
    const row = must(await supabase.from("sign_requests").insert({
      title: str(fd, "title"), kind: String(fd.get("kind") || "khac"), content: str(fd, "content"),
      amount: amount ? Number(amount) : null, approvers,
    }).select("id").single());
    id = row!.id;
  });
  if (res?.error) return res;
  revalidatePath("/trinh-ky");
  redirect(`/trinh-ky/${id}`);
}

export async function signAction(id: string, action: string, fd?: FormData) {
  return run(async () => {
    const supabase = await createClient();
    must(await supabase.rpc("sign_action", { p_id: id, p_action: action, p_note: fd ? str(fd, "note") : null }));
    revalidatePath(`/trinh-ky/${id}`);
    revalidatePath("/trinh-ky");
  });
}

export async function deleteSign(id: string) {
  const res = await run(async () => {
    const supabase = await createClient();
    const r = must(await supabase.from("sign_requests").delete().eq("id", id).select("id"));
    if (!r?.length) throw new Error("Không xóa được hồ sơ này");
  });
  if (res?.error) return res;
  revalidatePath("/trinh-ky");
  redirect("/trinh-ky");
}
