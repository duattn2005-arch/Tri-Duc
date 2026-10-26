"use client";

import { useActionState } from "react";
import { signIn } from "./actions";

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const [error, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="card p-6 space-y-4">
      {(error || notice) && (
        <p className="text-sm text-danger bg-danger-soft border border-danger/30 rounded-lg px-3 py-2" role="alert">{error || notice}</p>
      )}
      <input type="hidden" name="next" value={next} />
      <div>
        <label className="label" htmlFor="email">Số điện thoại hoặc email</label>
        <input id="email" name="email" type="text" required autoComplete="username" className="input" placeholder="0903123456" />
      </div>
      <div>
        <label className="label" htmlFor="password">Mật khẩu</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="input" />
      </div>
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Đang đăng nhập..." : "Đăng nhập"}</button>
    </form>
  );
}
