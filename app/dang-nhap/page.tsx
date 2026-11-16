import Image from "next/image";
import Link from "next/link";
import { brand } from "@/config/brand";
import { supabaseConfigured } from "@/lib/supabase/server";
import { LoginForm } from "./LoginForm";
import { TagScene } from "./Scene";
import { InstallApp } from "@/components/InstallApp";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; loi?: string; da_xac_nhan?: string }> }) {
  const { next, loi, da_xac_nhan } = await searchParams;
  const notice = !supabaseConfigured
    ? "Chưa cấu hình Supabase: thêm NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY."
    : loi === "khoa" ? "Tài khoản đang chờ quản trị viên duyệt hoặc đã bị khóa."
    : loi === "google" ? "Đăng nhập Google không thành công, vui lòng thử lại." : undefined;
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[1.1fr_1fr] bg-surface">
      {/* Bên trái (máy tính) / dải trên (điện thoại): nền xanh thẫm + tem 3D */}
      <section className="login-hero relative overflow-hidden text-white px-6 pt-8 pb-24 lg:p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="relative hidden lg:inline-flex self-start items-center rounded-xl bg-white px-3 py-2 shadow-lg"><Image src={brand.logo} alt={brand.companyName} width={brand.logoWidth} height={brand.logoHeight} className="h-7 w-auto" /></div>
        <div className="relative hidden lg:block"><TagScene /></div>
        <div className="relative lg:hidden mt-2"><TagScene small /></div>
        <div className="relative hidden lg:block max-w-xl">
          <h2 className="text-[36px] leading-[1.2] font-bold text-balance">Mỗi thiết bị một tấm tem, mỗi lần sửa đều có lịch sử.</h2>
          <p className="mt-3 text-white/75 leading-relaxed">Đăng nhập một lần, mỗi bộ phận thấy đúng phần việc của mình: kỹ thuật, kinh doanh, kho, kế toán, xuất nhập khẩu.</p>
        </div>
      </section>

      {/* Form */}
      <main className="relative -mt-16 lg:mt-0 px-4 pb-8 lg:px-12 flex flex-col items-center justify-center">
        <div className="w-full max-w-[400px] animate-page-in">
          <div className="rounded-3xl bg-surface p-6 sm:p-8 shadow-[0_24px_60px_-28px_rgba(6,47,58,0.45)] lg:shadow-none lg:p-0 border border-line lg:border-0">
            <Image src={brand.logo} alt={brand.companyName} title={brand.companyName} width={brand.logoWidth} height={brand.logoHeight} className="h-12 w-auto" priority />
            <h1 className="mt-6 text-2xl font-bold text-fg">Đăng nhập</h1>
            <p className="text-sm text-muted mt-1 mb-6">{brand.companyName}</p>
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
