import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // getClaims xác thực JWT tại chỗ (khóa ký bất đối xứng), không gọi Auth server mỗi request
  const { data } = await supabase.auth.getClaims();

  const publicPath = ["/dang-nhap", "/dang-ky", "/quen-mat-khau", "/api/push/send", "/api/cron/"].some((p) => request.nextUrl.pathname.startsWith(p));
  const claims = data?.claims as Record<string, any> | undefined;
  if (!claims && !publicPath) {
    const to = request.nextUrl.clone();
    to.pathname = "/dang-nhap";
    to.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(to);
  }

  // Phân quyền theo vai trò ngay tại proxy: kỹ thuật viên vào trang quản trị bị chuyển hướng ngay
  if (claims) {
    const role = (claims.app_metadata?.role || claims.user_metadata?.role) as string | undefined;
    if (role === "technician") {
      const p = request.nextUrl.pathname;
      if (["/phan-quyen", "/ky-thuat-vien", "/bao-tri", "/lich-su-quet"].some((prefix) => p === prefix || p.startsWith(`${prefix}/`))) {
        return NextResponse.redirect(new URL("/", request.url));
      }
      if (p === "/thiet-bi/tem" || p.startsWith("/thiet-bi/tem/")) {
        return NextResponse.redirect(new URL("/thiet-bi", request.url));
      }
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon|apple-icon|manifest.webmanifest|sw.js|offline.html|logo.png|icon-.*\\.png|assets|devices/|\\.well-known).*)"],
};
