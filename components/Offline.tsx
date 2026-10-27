"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { toast } from "./Toaster";

// Mất/có mạng lại: báo ngắn bằng toast (trạng thái thường trực đã có ở SyncStatus trên header) + chuyển trang bằng tải trang thật (service worker trả bản đã lưu).
// Có mạng: nhờ service worker lưu trang đang xem và các trang chính để dùng khi mất mạng.
export function Offline() {
  const [offline, setOffline] = useState(false);
  const pathname = usePathname();
  const params = useSearchParams();

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    const off = () => { update(); toast("Mất mạng: thay đổi được lưu trên máy"); };
    const on = () => { update(); toast("Đã có mạng, đang đồng bộ"); };
    update();
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  // Router Next đứng chờ có mạng mới chuyển trang -> khi mất mạng tự tải trang thật
  useEffect(() => {
    if (!offline) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target || e.metaKey || e.ctrlKey || e.shiftKey || a.origin !== location.origin || a.hash) return;
      e.preventDefault();
      e.stopPropagation();
      location.href = a.href;
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [offline]);

  // Trang mở bằng chuyển trang phía trình duyệt chưa có bản HTML trong service worker -> nhờ lưu
  useEffect(() => {
    const sw = navigator.serviceWorker?.controller;
    if (!sw || !navigator.onLine) return;
    const qs = params.toString();
    const t = setTimeout(() => sw.postMessage({ type: "cache-page", url: pathname + (qs ? `?${qs}` : "") }), 2000);
    return () => clearTimeout(t);
  }, [pathname, params]);

  // Lưu sẵn các trang chính, tối đa 10 phút/lần, sau khi trang đã tải xong
  useEffect(() => {
    const t = setTimeout(() => {
      const sw = navigator.serviceWorker?.controller;
      if (!sw || !navigator.onLine) return;
      try {
        if (Date.now() - Number(localStorage.getItem("warm-at") ?? 0) < 600000) return;
        localStorage.setItem("warm-at", String(Date.now()));
      } catch {}
      sw.postMessage({ type: "warm" });
    }, 5000);
    return () => clearTimeout(t);
  }, []);

  return null;
}
