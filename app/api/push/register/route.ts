import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const { platform = "android", fcm_token, endpoint, p256dh, auth } = body;

  if (fcm_token) {
    const key = `fcm:${fcm_token}`;
    const { error } = await supabase.from("push_subscriptions").upsert({
      endpoint: key,
      user_id: user.id,
      platform,
      fcm_token,
      p256dh: null,
      auth: null,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true, platform, fcm_token });
  }

  if (endpoint && p256dh && auth) {
    const { error } = await supabase.from("push_subscriptions").upsert({
      endpoint,
      user_id: user.id,
      platform: "web",
      fcm_token: null,
      p256dh,
      auth,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true, platform: "web" });
  }

  return NextResponse.json({ error: "Thiếu thông tin đăng ký thông báo" }, { status: 400 });
}

