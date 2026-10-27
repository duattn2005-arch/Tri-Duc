import { NextResponse } from "next/server";
import webpush from "web-push";
import { brand } from "@/config/brand";
import { createServiceClient } from "@/lib/supabase/server";
import { pushConfigured, secretMatches, vapidKeys } from "@/lib/push";

// Database gọi (trigger notifications_push qua pg_net) mỗi khi có thông báo mới: gửi tới mọi máy của người nhận
export async function POST(req: Request) {
  if (!pushConfigured() || !secretMatches(req.headers.get("x-push-secret"))) return NextResponse.json({ error: "Không có quyền" }, { status: 401 });
  const id = (await req.json().catch(() => null))?.id;
  if (typeof id !== "string") return NextResponse.json({ error: "Thiếu id" }, { status: 400 });
  const db = createServiceClient();
  const { data: n } = await db.from("notifications").select("user_id, title, body, link").eq("id", id).maybeSingle();
  if (!n) return NextResponse.json({ sent: 0 });
  const { data: subs } = await db.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", n.user_id);
  const { publicKey, privateKey } = vapidKeys();
  webpush.setVapidDetails(`mailto:${brand.email || "noreply@triduc.vn"}`, publicKey, privateKey);
  const payload = JSON.stringify({ title: n.title, body: n.body ?? "", link: n.link ?? "/thong-bao" });
  let sent = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 });
      sent++;
    } catch (e) {
      // Máy đã gỡ app / tắt thông báo: xóa đăng ký hết hạn
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
    }
  }));
  return NextResponse.json({ sent });
}
