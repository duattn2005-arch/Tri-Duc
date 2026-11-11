import { NextResponse } from "next/server";
import webpush from "web-push";
import { brand } from "@/config/brand";
import { createServiceClient } from "@/lib/supabase/server";
import { pushConfigured, secretMatches, vapidKeys } from "@/lib/push";
import { getFcmAccessToken, sendFcmMessage } from "@/lib/push-fcm";

// Database gọi (trigger notifications_push qua pg_net) mỗi khi có thông báo mới: gửi tới mọi máy của người nhận
export async function POST(req: Request) {
  if (!pushConfigured() || !secretMatches(req.headers.get("x-push-secret"))) {
    return NextResponse.json({ error: "Không có quyền" }, { status: 401 });
  }

  const id = (await req.json().catch(() => null))?.id;
  if (typeof id !== "string") return NextResponse.json({ error: "Thiếu id" }, { status: 400 });

  const db = createServiceClient();
  const { data: n } = await db.from("notifications").select("user_id, title, body, link").eq("id", id).maybeSingle();
  if (!n) return NextResponse.json({ sent: 0 });

  const { data: subs } = await db
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth, platform, fcm_token")
    .eq("user_id", n.user_id);

  if (!subs || subs.length === 0) return NextResponse.json({ sent: 0 });

  let sent = 0;
  const link = n.link ?? "/thong-bao";
  const bodyText = n.body ?? "";

  // 1. Gửi Web Push cho các subscription trình duyệt
  const webSubs = subs.filter((s) => !s.fcm_token && s.p256dh && s.auth);
  if (webSubs.length > 0) {
    const { publicKey, privateKey } = vapidKeys();
    webpush.setVapidDetails(`mailto:${brand.email || "noreply@triduc.vn"}`, publicKey, privateKey);
    const payload = JSON.stringify({ title: n.title, body: bodyText, link });

    await Promise.all(
      webSubs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh!, auth: s.auth! } }, payload, { TTL: 86400 });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) {
            await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
          }
        }
      })
    );
  }

  // 2. Gửi qua Firebase Cloud Messaging HTTP v1 cho Android / native app
  const fcmSubs = subs.filter((s) => !!s.fcm_token);
  if (fcmSubs.length > 0) {
    let serviceAccount: { project_id?: string; client_email?: string; private_key?: string } | null = null;
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      try {
        serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
      } catch {}
    } else if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
      serviceAccount = {
        project_id: process.env.FIREBASE_PROJECT_ID,
        client_email: process.env.FIREBASE_CLIENT_EMAIL,
        private_key: process.env.FIREBASE_PRIVATE_KEY,
      };
    }

    if (serviceAccount?.project_id && serviceAccount.client_email && serviceAccount.private_key) {
      try {
        const accessToken = await getFcmAccessToken(serviceAccount.client_email, serviceAccount.private_key);
        await Promise.all(
          fcmSubs.map(async (s) => {
            try {
              const res = await sendFcmMessage(serviceAccount!.project_id!, accessToken, s.fcm_token!, n.title, bodyText, link);
              if (res.ok) {
                sent++;
              } else if (res.status === 404 || res.data?.error?.details?.some((d: any) => d?.errorCode === "UNREGISTERED")) {
                await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
              }
            } catch (err) {
              console.error("FCM send error:", err);
            }
          })
        );
      } catch (err) {
        console.error("FCM access token error:", err);
      }
    }
  }

  return NextResponse.json({ sent });
}
