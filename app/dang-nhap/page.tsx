import Image from "next/image";
import { brand } from "@/config/brand";
import { supabaseConfigured } from "@/lib/supabase/server";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; loi?: string }> }) {
  const { next, loi } = await searchParams;
  const notice = !supabaseConfigured
    ? "Chưa cấu hình Supabase: thêm NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY."
    : loi === "khoa" ? "Tài khoản đã bị khóa hoặc chưa có hồ sơ." : undefined;
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 bg-[#f7f9fb]">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <Image src={brand.logo} alt={brand.companyName} title={brand.companyName} width={brand.logoWidth} height={brand.logoHeight} className="mx-auto h-16 w-auto" priority />
          <h1 className="mt-5 text-base font-bold text-[#0e7c86] leading-snug">{brand.companyName}</h1>
          <p className="text-[13px] text-[#505f76] mt-1">{brand.appSubtitle}</p>
        </div>
        <LoginForm next={next ?? "/"} notice={notice} />
      </div>
      <p className="mt-8 text-xs text-[#94a3b8] text-center">© {new Date().getFullYear()} {brand.companyName}</p>
    </div>
  );
}
