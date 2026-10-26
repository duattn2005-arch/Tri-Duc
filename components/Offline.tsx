"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { WifiOff } from "lucide-react";

// Mất mạng: dải báo + chuyển trang bằng tải trang thật (service worker trả bản đã lưu).
// Có mạng: nhờ service worker lưu trang đang xem và các trang chính để dùng khi mất mạng.
export function Offline() {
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

  if (!offline) return null;
  return (
    <div role="status" className="fixed inset-x-0 z-50 bottom-[calc(64px+env(safe-area-inset-bottom))] md:bottom-0 flex items-start gap-2 px-4 py-2 bg-amber-100 text-amber-900 border-t border-amber-300 text-sm print:hidden">
      <WifiOff className="w-4 h-4 mt-0.5 shrink-0" />
      <span>Đang mất mạng: đang dùng dữ liệu lưu trên máy. Quét QR và thay đổi được lưu lại, sẽ tự đồng bộ khi có mạng.</span>
    </div>
  );
}
