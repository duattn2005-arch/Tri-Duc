"use client";

import { useState, useTransition } from "react";
import { KeyRound } from "lucide-react";
import { grantTempPassword } from "./actions";

export function TempPasswordButton({ id, name, highlight }: { id: string; name: string; highlight: boolean }) {
  const [pw, setPw] = useState<string>();
  const [pending, start] = useTransition();
  if (pw)
    return (
      <div className="text-[13px] break-words rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1.5">
        Mật khẩu tạm của {name}: <b className="font-mono text-sm select-all">{pw}</b>
        <p className="text-muted">Báo cho người dùng, đăng nhập xong nên đổi mật khẩu.</p>
      </div>
    );
  return (
    <button
      type="button"
      disabled={pending}
      className={`${highlight ? "btn-primary" : "btn-outline"} px-2.5 whitespace-nowrap`}
      title="Cấp mật khẩu tạm"
      onClick={() => {
        if (!window.confirm(`Cấp mật khẩu tạm mới cho ${name}? Mật khẩu cũ sẽ không dùng được nữa.`)) return;
        start(async () => {
          const r = await grantTempPassword(id);
          if (r.error) window.alert(r.error);
          else setPw(r.password);
        });
      }}
    >
      <KeyRound className="w-4 h-4" />{highlight ? "Cấp MK tạm" : <span className="lg:sr-only">Cấp mật khẩu tạm</span>}
    </button>
  );
}
