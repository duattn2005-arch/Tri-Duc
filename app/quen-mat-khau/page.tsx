"use client";

import Image from "next/image";
import Link from "@/components/Link";
import { useActionState, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { RecoveryCode } from "@/components/RecoveryCode";
import { brand } from "@/config/brand";
import { recoverWithCode, requestReset } from "./actions";

const Err = ({ msg }: { msg?: string }) =>
  msg ? <p className="text-sm text-danger bg-danger-soft border border-danger/30 rounded-lg px-3 py-2" role="alert">{msg}</p> : null;

export default function ForgotPasswordPage() {
  const [tab, setTab] = useState<"code" | "admin">("code");
  const [codeState, codeAction, codePending] = useActionState(recoverWithCode, null);
  const [reqState, reqAction, reqPending] = useActionState(requestReset, null);
  const tabCls = (on: boolean) => `flex-1 py-2 text-sm rounded-lg ${on ? "bg-surface shadow-xs font-semibold text-primary-strong" : "text-muted"}`;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 ">
      <div className="w-full max-w-sm animate-page-in">
        <div className="text-center mb-5">
          <Image src={brand.logo} alt={brand.companyName} title={brand.companyName} width={brand.logoWidth} height={brand.logoHeight} className="mx-auto h-14 w-auto" priority />
          <h1 className="mt-4 text-base font-bold text-primary">Quên mật khẩu</h1>
        </div>

        <div className="flex gap-1 p-1 bg-line rounded-xl mb-3">
          <button type="button" className={tabCls(tab === "code")} onClick={() => setTab("code")}>Tôi có mã khôi phục</button>
          <button type="button" className={tabCls(tab === "admin")} onClick={() => setTab("admin")}>Không có mã</button>
        </div>

        <div className={tab === "code" ? "" : "hidden"}>{codeState?.newCode ? (
          <div className="card p-6 space-y-4 text-center">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" />
            <p className="font-semibold">Đã đặt mật khẩu mới</p>
            <p className="text-sm text-muted">Mã khôi phục cũ đã hết hiệu lực. Đây là mã mới của bạn:</p>
            <RecoveryCode code={codeState.newCode} />
            <Link href="/dang-nhap" className="btn-primary w-full">Đăng nhập</Link>
          </div>
        ) : (
          <form action={codeAction} className="card p-6 space-y-3">
            <Err msg={codeState?.error} />
            <label className="block"><span className="label">Số điện thoại đăng nhập</span><input name="phone" required type="tel" inputMode="tel" autoComplete="username" className="input" placeholder="0903123456" /></label>
            <label className="block"><span className="label">Mã khôi phục</span><input name="code" required autoComplete="off" autoCapitalize="characters" className="input font-mono uppercase tracking-wider" placeholder="TD-XXXX-XXXX" /></label>
            <label className="block"><span className="label">Mật khẩu mới (tối thiểu 8 ký tự)</span><input name="password" required type="password" minLength={8} autoComplete="new-password" className="input" /></label>
            <label className="block"><span className="label">Nhập lại mật khẩu mới</span><input name="password2" required type="password" minLength={8} autoComplete="new-password" className="input" /></label>
            <button type="submit" disabled={codePending} className="btn-primary w-full">{codePending ? "Đang xử lý..." : "Đặt mật khẩu mới"}</button>
          </form>
        )}</div>

        <div className={tab === "admin" ? "" : "hidden"}>{reqState?.requested ? (
          <div className="card p-6 text-center">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" />
            <p className="font-semibold mt-3">Đã gửi yêu cầu</p>
            <p className="text-sm text-muted mt-2">
              Nếu số điện thoại có tài khoản, quản trị viên sẽ nhận được thông báo và cấp mật khẩu tạm cho bạn (qua điện thoại/Zalo).
              {brand.phone && <> Cần gấp, gọi <a href={`tel:${brand.phone.split("–").pop()!.replace(/\D/g, "")}`} className="font-semibold text-primary">{brand.phone}</a>.</>}
            </p>
            <Link href="/dang-nhap" className="btn-primary w-full mt-4">Về trang đăng nhập</Link>
          </div>
        ) : (
          <form action={reqAction} className="card p-6 space-y-3">
            <Err msg={reqState?.error} />
            <p className="text-sm text-muted">Mất mã khôi phục? Gửi yêu cầu, quản trị viên sẽ cấp mật khẩu tạm cho bạn.</p>
            <label className="block"><span className="label">Số điện thoại đăng nhập</span><input name="phone" required type="tel" inputMode="tel" className="input" placeholder="0903123456" /></label>
            <button type="submit" disabled={reqPending} className="btn-primary w-full">{reqPending ? "Đang gửi..." : "Gửi yêu cầu cấp lại mật khẩu"}</button>
          </form>
        )}</div>

        <p className="text-sm text-center mt-4"><Link href="/dang-nhap" className="text-primary font-semibold hover:underline">← Quay lại đăng nhập</Link></p>
      </div>
    </div>
  );
}
