"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Mất mạng: chỉ hiện "Ngoại tuyến" ở SyncStatus trên header (không dải/toast) + chuyển trang bằng tải trang thật (service worker trả bản đã lưu).
// Có mạng (chỉ KTV, cachePages): nhờ service worker lưu trang đang xem và các trang chính để dùng khi mất mạng.
export function Offline({ cachePages = false }: { cachePages?: boolean }) {
  const [offline, setOffline] = useState(false);
  const pathname = usePathname();
  const params = useSearchParams();

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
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
    if (!cachePages || !sw || !navigator.onLine) return;
    const qs = params.toString();
    const t = setTimeout(() => sw.postMessage({ type: "cache-page", url: pathname + (qs ? `?${qs}` : "") }), 2000);
    return () => clearTimeout(t);
  }, [pathname, params, cachePages]);

  // Lưu sẵn các trang chính, tối đa 60 phút/lần, sau khi trang đã tải xong
  useEffect(() => {
    const t = setTimeout(() => {
      const sw = navigator.serviceWorker?.controller;
      if (!cachePages || !sw || !navigator.onLine) return;
      try {
        if (Date.now() - Number(localStorage.getItem("warm-at-v3") ?? 0) < 3600000) return;
        localStorage.setItem("warm-at-v3", String(Date.now()));
      } catch {}
      sw.postMessage({ type: "warm" });
    }, 5000);
    return () => clearTimeout(t);
  }, [cachePages]);

  return null;
}
