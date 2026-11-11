"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { forgetOfflineLogin } from "@/lib/offline/auth";
import { clearLocalData } from "@/lib/offline/pull";

export function RegisterSW() {
  const pathname = usePathname();
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js");
  }, []);
  // Chỉ đăng xuất chủ động (?out=1) mới xóa trang/dữ liệu lưu; hết phiên thì giữ để đăng nhập ngoại tuyến. Giữ db.ops (chờ đồng bộ).
  useEffect(() => {
    if (!pathname.startsWith("/dang-nhap") || new URLSearchParams(location.search).get("out") !== "1") return;
    navigator.serviceWorker?.controller?.postMessage({ type: "clear" });
    clearLocalData().catch(() => {});
    forgetOfflineLogin().catch(() => {});
    history.replaceState(null, "", "/dang-nhap");
  }, [pathname]);
  return null;
}
