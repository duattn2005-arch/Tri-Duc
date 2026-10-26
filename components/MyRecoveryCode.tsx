"use client";

import { useState, useTransition } from "react";
import { ShieldCheck } from "lucide-react";
import { issueMyRecoveryCode } from "@/app/dang-nhap/actions";
import { RecoveryCode } from "./RecoveryCode";

export function MyRecoveryCode() {
  const [code, setCode] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div className="mt-5 pt-4 border-t border-[#e2e8f0]">
      <h3 className="text-sm font-semibold">Mã khôi phục mật khẩu</h3>
      <p className="text-xs text-[#64748b] mt-1 mb-3">Dùng khi quên mật khẩu để tự đặt lại, không cần nhờ quản trị viên. Tạo mã mới thì mã cũ hết hiệu lực.</p>
      {code ? <RecoveryCode code={code} /> : (
        <button type="button" disabled={pending} className="btn-outline" onClick={() => start(async () => setCode(await issueMyRecoveryCode()))}>
          <ShieldCheck className="w-4 h-4" />{pending ? "Đang tạo..." : "Tạo mã khôi phục mới"}
        </button>
      )}
    </div>
  );
}
