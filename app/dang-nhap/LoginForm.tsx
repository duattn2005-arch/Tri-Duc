"use client";

import { useState, useTransition } from "react";
import Link from "@/components/Link";
import { Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { signIn } from "./actions";
import { createClient } from "@/lib/supabase/client";
import { saveOfflineLogin, setOfflineSession, verifyOfflineLogin } from "@/lib/offline/auth";

const OFFLINE_ERR = "Không có mạng: chỉ đăng nhập được bằng tài khoản đã đăng nhập trên máy này";

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [show, setShow] = useState(false);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const id = String(fd.get("email") ?? "");
    const pw = String(fd.get("password") ?? "");
    setError(null);
    start(async () => {
      const goOffline = async () => {
        const p = await verifyOfflineLogin(id, pw).catch(() => null);
        if (!p) return setError(OFFLINE_ERR);
        setOfflineSession(p);
        location.href = next.startsWith("/") && !next.startsWith("//") ? next : "/";
      };
      if (!navigator.onLine) return goOffline();
      let r;
      try { r = await signIn(null, fd); } catch { return goOffline(); }
      if (typeof r === "string") return setError(r);
      if (!r) return;
      await saveOfflineLogin(id, pw, r.profile).catch(() => {});
      location.href = r.next;
    });
  }

  function google() {
    setError(null);
    start(async () => {
      const redirectTo = `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
      const { error } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
      if (error) setError("Không mở được đăng nhập Google, vui lòng thử lại");
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {(error || notice) && (
        <p className="text-sm text-danger bg-danger-soft border border-danger/30 rounded-lg px-3 py-2" role="alert">{error || notice}</p>
      )}
      <div>
        <label className="label" htmlFor="email">Số điện thoại hoặc email</label>
        <div className="relative">
          <UserRound className="absolute left-3.5 top-1/2 -translate-y-1/2 size-[18px] text-subtle pointer-events-none" aria-hidden />
          <input id="email" name="email" type="text" required autoComplete="username" className="input lg:min-h-12 min-h-12 pl-11" placeholder="0903123456" />
        </div>
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label className="label" htmlFor="password">Mật khẩu</label>
          <Link href="/quen-mat-khau" className="text-xs text-primary font-semibold hover:underline">Quên mật khẩu?</Link>
        </div>
        <div className="relative">
          <LockKeyhole className="absolute left-3.5 top-1/2 -translate-y-1/2 size-[18px] text-subtle pointer-events-none" aria-hidden />
          <input id="password" name="password" type={show ? "text" : "password"} required autoComplete="current-password" className="input lg:min-h-12 min-h-12 pl-11 pr-12" />
          <button type="button" onClick={() => setShow(!show)} className="absolute right-1.5 top-1/2 -translate-y-1/2 size-9 grid place-items-center rounded-lg text-subtle hover:text-fg hover:bg-primary-soft" aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>
            {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>
      </div>
      <input type="hidden" name="next" value={next} />
      <button type="submit" disabled={pending} className="btn-3d w-full">{pending ? "Đang đăng nhập..." : "Đăng nhập"}</button>
      <div className="flex items-center gap-3 text-xs text-subtle"><span className="h-px flex-1 bg-line" />hoặc<span className="h-px flex-1 bg-line" /></div>
      <button type="button" onClick={google} disabled={pending} className="btn-outline w-full min-h-12 lg:min-h-12 text-fg">
        <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>
        Tiếp tục với Google
      </button>
    </form>
  );
}
