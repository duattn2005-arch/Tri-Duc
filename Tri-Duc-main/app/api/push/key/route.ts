import { NextResponse } from "next/server";
import { pushConfigured, vapidKeys } from "@/lib/push";

// Khóa công khai VAPID để trình duyệt đăng ký nhận thông báo đẩy
export function GET() {
  if (!pushConfigured()) return NextResponse.json({ error: "Máy chủ chưa cấu hình thông báo đẩy" }, { status: 503 });
  return NextResponse.json({ key: vapidKeys().publicKey });
}
