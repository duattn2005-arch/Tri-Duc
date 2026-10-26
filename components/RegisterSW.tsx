"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function RegisterSW() {
  const pathname = usePathname();
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js");
  }, []);
  // Về trang đăng nhập (đăng xuất/hết phiên): xóa các trang đã lưu để xem khi mất mạng
  useEffect(() => {
    if (pathname.startsWith("/dang-nhap")) navigator.serviceWorker?.controller?.postMessage({ type: "clear" });
  }, [pathname]);
  return null;
}
