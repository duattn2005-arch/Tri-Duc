"use client";

import { useState, useTransition } from "react";
import { signIn } from "./actions";
import { createClient } from "@/lib/supabase/client";
import { saveOfflineLogin, setOfflineSession, verifyOfflineLogin } from "@/lib/offline/auth";

const OFFLINE_ERR = "Không có mạng: chỉ đăng nhập được bằng tài khoản đã đăng nhập trên máy này";

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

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
    <form onSubmit={submit} className="card p-6 space-y-4">
      {(error || notice) && (
        <p className="text-sm text-danger bg-danger-soft border border-danger/30 rounded-lg px-3 py-2" role="alert">{error || notice}</p>
      )}
      <div>
        <label className="label" htmlFor="email">Số điện thoại hoặc email</label>
        <input id="email" name="email" type="text" required autoComplete="username" className="input" placeholder="0903123456" />
      </div>
      <div>
        <label className="label" htmlFor="password">Mật khẩu</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="input" />
      </div>
      <input type="hidden" name="next" value={next} />
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Đang đăng nhập..." : "Đăng nhập"}</button>
      <button type="button" onClick={google} disabled={pending} className="btn-outline w-full">Tiếp tục với Google</button>
    </form>
  );
}
