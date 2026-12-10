"use client";

import Image from "next/image";
import Link from "@/components/Link";
import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { brand } from "@/config/brand";
import { RecoveryCode } from "@/components/RecoveryCode";
import { signUp } from "./actions";

export default function SignUpPage() {
  const [state, action, pending] = useActionState(signUp, null);
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 ">
      <div className="w-full max-w-sm animate-page-in">
        <div className="text-center mb-6">
          <Image src={brand.logo} alt={brand.companyName} title={brand.companyName} width={brand.logoWidth} height={brand.logoHeight} className="mx-auto h-14 w-auto" priority />
          <h1 className="mt-4 text-base font-bold text-primary">Đăng ký tài khoản nhân viên</h1>
          <p className="text-[13px] text-muted mt-1">Tài khoản dùng được sau khi quản trị viên duyệt</p>
        </div>

        {state?.ok ? (
          <div className="card p-6 text-center">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" />
            <p className="font-semibold mt-3">Đăng ký thành công</p>
            <p className="text-sm text-muted mt-2">
              Tài khoản đang chờ quản trị viên duyệt. Sau khi được duyệt, bạn đăng nhập bằng số điện thoại và mật khẩu vừa tạo.
            </p>
            {state.code && <div className="mt-4"><RecoveryCode code={state.code} /></div>}
            <Link href="/dang-nhap" className="btn-primary w-full mt-4">Về trang đăng nhập</Link>
          </div>
        ) : (
          <form action={action} className="card p-6 space-y-3">
            {state?.error && <p className="text-sm text-danger bg-danger-soft border border-danger/30 rounded-lg px-3 py-2" role="alert">{state.error}</p>}
            <label className="block"><span className="label">Họ và tên *</span><input name="full_name" required autoComplete="name" className="input" /></label>
            <label className="block"><span className="label">Số điện thoại * (dùng để đăng nhập)</span><input name="phone" required type="tel" autoComplete="tel" inputMode="tel" className="input" placeholder="0903 123 456" /></label>
            <label className="block"><span className="label">Bộ phận *</span>
              <select name="dept" required defaultValue="" className="input">
                <option value="" disabled>Chọn bộ phận</option>
                <option value="technician">Kỹ thuật</option>
                <option value="sales">Kinh doanh</option>
                <option value="warehouse">Kho</option>
                <option value="accountant">Kế toán</option>
                <option value="import_export">Xuất nhập khẩu</option>
              </select>
            </label>
            {/* Ô bẫy chống bot: ẩn với người dùng */}
            <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
            <label className="block"><span className="label">Mật khẩu * (tối thiểu 8 ký tự)</span><input name="password" required type="password" minLength={8} autoComplete="new-password" className="input" /></label>
            <label className="block"><span className="label">Nhập lại mật khẩu *</span><input name="password2" required type="password" minLength={8} autoComplete="new-password" className="input" /></label>
            <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Đang đăng ký..." : "Đăng ký"}</button>
            <p className="text-sm text-center text-muted">Đã có tài khoản? <Link href="/dang-nhap" className="text-primary font-semibold hover:underline">Đăng nhập</Link></p>
          </form>
        )}
      </div>
      <p className="mt-8 text-xs text-subtle text-center">© {new Date().getFullYear()} {brand.companyName}</p>
    </div>
  );
}
