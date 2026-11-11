"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { must, run } from "@/lib/action";

export async function openNotification(id: string, link: string | null) {
  const profile = await getProfile();
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", profile.id).is("read_at", null);
  revalidatePath("/", "layout");
  redirect(link && /^\/(?!\/)/.test(link) ? link : "/thong-bao");
}

export async function markAllRead() {
  const profile = await getProfile();
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", profile.id).is("read_at", null);
  revalidatePath("/", "layout");
}

// Đăng ký nhận thông báo đẩy cho máy này (1 máy = 1 endpoint; máy đổi người dùng thì chuyển sang người mới)
export async function savePushSub(sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }) {
  return run(async () => {
    const me = await getProfile();
    const { endpoint, keys } = sub ?? {};
    if (!endpoint?.startsWith("https://") || endpoint.length > 1000 || !keys?.p256dh || !keys.auth) throw new Error("Đăng ký thông báo không hợp lệ");
    const db = createServiceClient();
    must(await db.from("push_subscriptions").upsert({ endpoint, user_id: me.id, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: "endpoint" }));
  });
}

export async function removePushSub(endpoint: string) {
  return run(async () => {
    const me = await getProfile();
    must(await createServiceClient().from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", me.id));
  });
}
