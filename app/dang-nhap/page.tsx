import Image from "next/image";
import Link from "next/link";
import { brand } from "@/config/brand";
import { supabaseConfigured } from "@/lib/supabase/server";
import { LoginForm } from "./LoginForm";
import { InstallApp } from "@/components/InstallApp";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; loi?: string; da_xac_nhan?: string }> }) {
  const { next, loi, da_xac_nhan } = await searchParams;
  const notice = !supabaseConfigured
    ? "Chưa cấu hình Supabase: thêm NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY."
    : loi === "khoa" ? "Tài khoản đang chờ quản trị viên duyệt hoặc đã bị khóa."
    : loi === "google" ? "Đăng nhập Google không thành công, vui lòng thử lại." : undefined;
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 ">
      <div className="w-full max-w-sm animate-page-in">
        <div className="text-center mb-6">
          <Image src={brand.logo} alt={brand.companyName} title={brand.companyName} width={brand.logoWidth} height={brand.logoHeight} className="mx-auto h-16 w-auto" priority />
          <h1 className="mt-5 text-base font-bold text-primary leading-snug">{brand.companyName}</h1>
          <p className="text-[13px] text-muted mt-1">Sửa chữa, bảo trì &amp; kinh doanh thiết bị y tế</p>
        </div>
        {da_xac_nhan && (
          <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 mb-3">Đã xác nhận email. Bạn đăng nhập được sau khi quản trị viên duyệt tài khoản.</p>
        )}
        <LoginForm next={next ?? "/"} notice={notice} />
        <InstallApp className="mt-3" />
        <p className="mt-4 text-sm text-center">
          <Link href="/quen-mat-khau" className="text-primary font-semibold hover:underline">Quên mật khẩu?</Link>
        </p>
        <p className="text-sm text-center text-muted mt-3">
          Kỹ thuật viên mới? <Link href="/dang-ky" className="text-primary font-semibold hover:underline">Đăng ký tài khoản</Link>
        </p>
      </div>
      <p className="mt-8 text-xs text-subtle text-center">© {new Date().getFullYear()} {brand.companyName}</p>
    </div>
  );
}
