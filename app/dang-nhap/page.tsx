import Image from "next/image";
import Link from "next/link";
import { brand } from "@/config/brand";
import { supabaseConfigured } from "@/lib/supabase/server";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; loi?: string; da_xac_nhan?: string }> }) {
  const { next, loi, da_xac_nhan } = await searchParams;
  const notice = !supabaseConfigured
    ? "Chưa cấu hình Supabase: thêm NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY."
    : loi === "khoa" ? "Tài khoản đang chờ quản trị viên duyệt hoặc đã bị khóa." : undefined;
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 bg-[#f7f9fb]">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <Image src={brand.logo} alt={brand.companyName} title={brand.companyName} width={brand.logoWidth} height={brand.logoHeight} className="mx-auto h-16 w-auto" priority />
          <h1 className="mt-5 text-base font-bold text-[#0e7c86] leading-snug">{brand.companyName}</h1>
          <p className="text-[13px] text-[#505f76] mt-1">{brand.appSubtitle}</p>
        </div>
        {da_xac_nhan && (
          <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 mb-3">Đã xác nhận email. Bạn đăng nhập được sau khi quản trị viên duyệt tài khoản.</p>
        )}
        <LoginForm next={next ?? "/"} notice={notice} />
        <details className="mt-4 text-sm text-center text-[#505f76]">
          <summary className="cursor-pointer text-[#0e7c86] font-semibold">Quên mật khẩu?</summary>
          <p className="mt-2 card p-3 text-left">
            Liên hệ công ty{brand.phone && <> qua số <a href={`tel:${brand.phone}`} className="font-semibold text-[#0e7c86]">{brand.phone}</a></>} để được quản trị viên cấp lại mật khẩu mới. Đăng nhập xong bạn nên đổi sang mật khẩu của riêng mình.
          </p>
        </details>
        <p className="text-sm text-center text-[#505f76] mt-3">
          Kỹ thuật viên mới? <Link href="/dang-ky" className="text-[#0e7c86] font-semibold hover:underline">Đăng ký tài khoản</Link>
        </p>
      </div>
      <p className="mt-8 text-xs text-[#94a3b8] text-center">© {new Date().getFullYear()} {brand.companyName}</p>
    </div>
  );
}
