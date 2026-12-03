import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Tên miền thật để chuyển hướng. Sau Passenger/Apache, request.url là 0.0.0.0:3000 và header x-forwarded-*
// có thể chứa nhiều giá trị ("https, http") → ưu tiên biến môi trường, header chỉ lấy giá trị đầu, mặc định https.
function siteOrigin(request: NextRequest): string {
  const env = (process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || "").trim().replace(/\/+$/, "");
  if (/^https?:\/\/[^/\s]+$/.test(env)) return env;
  const first = (name: string) => request.headers.get(name)?.split(",")[0]?.trim() || "";
  const host = first("x-forwarded-host") || first("host");
  const proto = first("x-forwarded-proto") === "http" && /^(localhost|127\.|0\.0\.0\.0)/.test(host) ? "http" : "https";
  if (host && /^[a-z0-9.-]+(:\d+)?$/i.test(host)) return `${proto}://${host}`;
  return "https://pm.ytetriduc.vn";
}

// Google (OAuth) quay về đây: đổi code lấy phiên; tài khoản mới (trigger handle_new_user tạo profile active=false) phải chờ admin duyệt
export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  // Cookie phiên gắn thẳng vào response chuyển hướng (không phụ thuộc cookies() của next/headers)
  const jar = new Map<string, { name: string; value: string; options?: Record<string, unknown> }>();
  const to = (path: string) => {
    const res = NextResponse.redirect(new URL(path, origin), 303);
    jar.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
    res.headers.set("Cache-Control", "no-store");
    return res;
  };

  try {
    const { searchParams } = request.nextUrl;
    const code = searchParams.get("code");
    const nextParam = searchParams.get("next") ?? "/";
    const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";
    if (!code) return to("/dang-nhap?loi=google");

    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => list.forEach((c) => jar.set(c.name, c)),
      },
    });
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      console.error("[auth/callback] exchangeCodeForSession:", error?.message);
      return to("/dang-nhap?loi=google");
    }

    const { data: p } = await supabase.from("profiles").select("active").eq("id", data.user.id).maybeSingle();
    if (!p?.active) {
      await supabase.auth.signOut();
      return to("/dang-nhap?loi=khoa");
    }
    return to(next);
  } catch (e) {
    console.error("[auth/callback] lỗi:", e);
    return to("/dang-nhap?loi=google");
  }
}
