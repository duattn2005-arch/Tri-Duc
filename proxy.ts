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

  const publicPath = ["/dang-nhap", "/dang-ky", "/quen-mat-khau", "/cai-app", "/auth/callback", "/chinh-sach-bao-mat", "/api/push/send", "/api/cron/"].some((p) => request.nextUrl.pathname.startsWith(p));
  const claims = data?.claims as Record<string, any> | undefined;
  if (!claims && !publicPath) {
    const to = request.nextUrl.clone();
    to.pathname = "/dang-nhap";
    to.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(to);
  }

  // Phân quyền theo vai trò ngay tại proxy (lớp phụ; trang + RLS vẫn tự kiểm): kỹ thuật viên vào trang quản trị bị chuyển hướng ngay
  if (claims) {
    const role = (claims.app_metadata?.role || claims.user_metadata?.role) as string | undefined;
    const p = request.nextUrl.pathname;
    const under = (list: string[]) => list.some((prefix) => p === prefix || p.startsWith(`${prefix}/`));
    const sales = role === "sales" || role === "sales_manager";
    // Bộ phận kinh doanh chỉ dùng trang kinh doanh + thông báo; kỹ thuật không vào trang kinh doanh
    if (sales && (p === "/" || under(["/phieu", "/bao-tri", "/thiet-bi", "/quet", "/lich-su-quet", "/phan-quyen", "/ky-thuat-vien", "/dong-bo", "/in/phieu"]))) {
      return NextResponse.redirect(new URL("/kinh-doanh", request.url));
    }
    // Thủ kho / kế toán / XNK: chỉ trang của mình + trang phân hệ (trang tự kiểm mức quyền) + thông báo
    const home = role === "warehouse" ? "/kho" : role === "accountant" ? "/ke-toan" : role === "import_export" ? "/xnk" : null;
    if (home && !under([...(role === "warehouse" ? ["/kho", "/in/kho", "/hang-hoa"] : []), "/thong-bao", "/tai-lieu", "/bieu-mau", "/file", "/giay-to", "/trinh-ky", "/van-ban", "/in/van-ban", "/ho-so-thau", "/tim-ho-so", "/giao-hang", "/xnk", "/cong-no", "/ke-toan", "/in/doi-chieu", "/de-nghi-ky-thuat", "/ke-hoach-cong-tac", "/du-an", "/bang-gia", "/bang-thuong", "/cai-dat-app", "/api", "/dang-nhap", "/dang-ky", "/quen-mat-khau", "/cai-app"])) {
      return NextResponse.redirect(new URL(home, request.url));
    }
    if ((role === "technician" || sales) && under(["/kho", "/in/kho"])) {
      return NextResponse.redirect(new URL(sales ? "/kinh-doanh" : "/", request.url));
    }
    if ((role === "technician" || role === "manager") && under(["/kinh-doanh", "/khach-hang", "/co-hoi", "/bao-gia", "/hang-hoa", "/bao-cao-kinh-doanh", "/cai-dat-bao-gia", "/in/bao-gia", "/di-vien", "/in/di-vien"])) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    if (role === "technician") {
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
  matcher: ["/((?!_next/static|_next/image|icon|apple-icon|manifest.webmanifest|sw.js|offline.html|logo.png|icon-.*\\.png|assets|devices/|splash/|\\.well-known).*)"],
};
