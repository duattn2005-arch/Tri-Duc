"use client";

import { useState } from "react";
import { Copy, ShieldCheck } from "lucide-react";

// Hiện mã khôi phục một lần duy nhất, nhắc người dùng lưu lại
export function RecoveryCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl border-2 border-dashed border-primary bg-primary-soft/40 p-4 text-center">
      <p className="text-xs font-semibold text-primary-strong flex items-center justify-center gap-1"><ShieldCheck className="w-4 h-4" />MÃ KHÔI PHỤC MẬT KHẨU</p>
      <p className="font-mono text-2xl font-bold tracking-widest my-2 select-all">{code}</p>
      <button
        type="button"
        className="btn-outline text-xs py-1.5"
        onClick={() => navigator.clipboard?.writeText(code).then(() => setCopied(true))}
      >
        <Copy className="w-3.5 h-3.5" />{copied ? "Đã sao chép" : "Sao chép"}
      </button>
      <p className="text-xs text-danger mt-3 font-medium">
        Chụp màn hình hoặc ghi lại mã này. Mã chỉ hiện MỘT lần, dùng khi quên mật khẩu để tự đặt lại.
      </p>
    </div>
  );
}
