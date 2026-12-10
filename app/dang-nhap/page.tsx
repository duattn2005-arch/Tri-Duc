import Image from "next/image";
import Link from "@/components/Link";
import { brand } from "@/config/brand";
import { supabaseConfigured } from "@/lib/supabase/server";
import { LoginForm } from "./LoginForm";
import { HospitalScene } from "./Scene";
import { InstallApp } from "@/components/InstallApp";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; loi?: string; da_xac_nhan?: string }> }) {
  const { next, loi, da_xac_nhan } = await searchParams;
  const notice = !supabaseConfigured
    ? "Chưa cấu hình Supabase: thêm NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY."
    : loi === "khoa" ? "Tài khoản đang chờ quản trị viên duyệt hoặc đã bị khóa."
    : loi === "google" ? "Đăng nhập Google không thành công, vui lòng thử lại." : undefined;
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[1.1fr_1fr] bg-surface">
      {/* Bên trái (máy tính) / dải trên (điện thoại): nền sáng + bệnh viện isometric */}
      <section className="login-hero relative overflow-hidden px-6 pt-6 pb-20 lg:px-14 lg:py-12 lg:flex lg:flex-col lg:gap-8">
        <Image src={brand.logo} alt={brand.companyName} width={brand.logoWidth} height={brand.logoHeight} className="relative hidden lg:block h-11 w-auto self-start" priority />
        <div className="relative hidden lg:block">
          <h2 className="text-[44px] leading-[1.15] font-bold text-fg">Mỗi thiết bị một tấm tem,<br /><span className="login-headline">mỗi lần sửa đều có lịch sử.</span></h2>
          <p className="mt-4 text-lg text-muted max-w-xl">Đăng nhập một lần, mỗi bộ phận thấy đúng phần việc của mình: kỹ thuật, kinh doanh, kho, kế toán, xuất nhập khẩu.</p>
        </div>
        <div className="relative hidden lg:flex flex-1 items-center"><HospitalScene /></div>
        <div className="relative lg:hidden"><HospitalScene small /></div>
      </section>

      {/* Form */}
      <main className="relative -mt-16 lg:mt-0 px-4 pb-8 lg:px-12 flex flex-col items-center justify-center">
        <div className="w-full max-w-[400px] animate-page-in">
          <div className="rounded-3xl bg-surface p-6 sm:p-8 shadow-[0_24px_60px_-28px_rgba(6,47,58,0.45)] lg:shadow-none lg:p-0 border border-line lg:border-0">
            <Image src={brand.logo} alt={brand.companyName} title={brand.companyName} width={brand.logoWidth} height={brand.logoHeight} className="h-12 w-auto" priority />
            <p className="mt-6 inline-block rounded-full bg-primary-soft text-primary text-xs font-bold tracking-wider px-3 py-1.5">HỆ THỐNG QUẢN LÝ THIẾT BỊ Y TẾ</p>
            <h1 className="mt-3 text-[26px] sm:text-[28px] leading-tight font-bold text-fg">Chào mừng đến với <span className="login-headline whitespace-nowrap">{brand.shortName}</span></h1>
            <p className="text-sm text-muted mt-1.5 mb-6">Đăng nhập để vào không gian làm việc của bạn.</p>
            {da_xac_nhan && (
              <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 mb-4">Đã xác nhận email. Bạn đăng nhập được sau khi quản trị viên duyệt tài khoản.</p>
            )}
            <LoginForm next={next ?? "/"} notice={notice} />
            <p className="text-sm text-center text-muted mt-6">
              Kỹ thuật viên mới? <Link href="/dang-ky" className="text-primary font-semibold hover:underline">Đăng ký tài khoản</Link>
            </p>
          </div>
          <InstallApp className="mt-4" />
          <p className="mt-6 text-xs text-subtle text-center">© {new Date().getFullYear()} {brand.companyName}</p>
        </div>
      </main>
    </div>
  );
}
