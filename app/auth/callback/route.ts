import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Google (OAuth) quay về đây: đổi code lấy phiên; tài khoản mới (trigger handle_new_user tạo profile active=false) phải chờ admin duyệt
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";
  // Sau proxy của hosting request.url là 0.0.0.0:3000 → lấy tên miền thật từ header
  const h = request.headers;
  const origin = `${h.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "")}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const to = (path: string) => NextResponse.redirect(new URL(path, origin));
  if (!code) return to("/dang-nhap?loi=google");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return to("/dang-nhap?loi=google");

  const { data: p } = await supabase.from("profiles").select("active").eq("id", data.user.id).maybeSingle();
  if (!p?.active) {
    await supabase.auth.signOut();
    return to("/dang-nhap?loi=khoa");
  }
  return to(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}
