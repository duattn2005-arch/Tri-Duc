"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing } from "lucide-react";
import { removePushSub, savePushSub } from "@/app/(app)/thong-bao/actions";
import { toast } from "./Toaster";

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

// Bật/tắt thông báo đẩy về máy (cả khi đã đóng app). iPhone cần cài app lên màn hình chính trước
export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState(ios && !standalone ? "ios-install" : "unsupported");
    if (Notification.permission === "denied") return setState("denied");
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setState(s ? "on" : "off"), () => setState("off"));
  }, []);

  async function enable() {
    setBusy(true);
    try {
      if ((await Notification.requestPermission()) !== "granted") { setState("denied"); return; }
      const res = await fetch("/api/push/key");
      const { key, error } = await res.json();
      if (!key) throw new Error(error || "Máy chủ chưa sẵn sàng gửi thông báo");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const r = await savePushSub(sub.toJSON() as Parameters<typeof savePushSub>[0]);
      if (r?.error) throw new Error(r.error);
      setState("on");
      toast("Đã bật thông báo về máy này");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Không bật được thông báo", true);
    } finally { setBusy(false); }
  }

  async function disable() {
    setBusy(true);
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) { await removePushSub(sub.endpoint); await sub.unsubscribe(); }
      setState("off");
      toast("Đã tắt thông báo về máy này");
    } finally { setBusy(false); }
  }

  if (state === "loading" || state === "unsupported") return null;
  if (state === "ios-install") return <p className="text-[13px] text-muted">iPhone: bấm Chia sẻ → “Thêm vào MH chính”, mở app từ màn hình chính rồi bật thông báo.</p>;
  if (state === "denied") return <p className="text-[13px] text-muted">Thông báo đang bị chặn. Mở cài đặt trang web (biểu tượng ổ khóa cạnh địa chỉ) → Thông báo → Cho phép.</p>;
  return state === "on"
    ? <button type="button" disabled={busy} onClick={disable} className="btn-outline"><BellOff className="w-4 h-4" />Tắt thông báo về máy</button>
    : <button type="button" disabled={busy} onClick={enable} className="btn-primary"><BellRing className="w-4 h-4" />Bật thông báo về máy</button>;
}
