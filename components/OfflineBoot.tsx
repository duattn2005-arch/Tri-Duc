"use client";

import { useEffect } from "react";
import { db } from "@/lib/offline/db";
import { startAutoSync } from "@/lib/offline/queue";

// Bật đồng bộ nền: đẩy hàng đợi, tải dữ liệu theo quyền + quyền quét đã ký
export function OfflineBoot({ cacheTickets = false }: { cacheTickets?: boolean }) {
  useEffect(() => startAutoSync(), []);

  // Nhờ service worker lưu sẵn trang chi tiết các phiếu đang mở để mở được khi mất mạng
  useEffect(() => {
    if (!cacheTickets) return;
    const t = setTimeout(async () => {
      const sw = navigator.serviceWorker?.controller;
      if (!sw || !navigator.onLine) return;
      try {
        if (Date.now() - Number(localStorage.getItem("cache-tickets-at") ?? 0) < 1800000) return;
        localStorage.setItem("cache-tickets-at", String(Date.now()));
        const open = await db.tickets.filter((x) => x.status !== "done" && x.status !== "cancelled").limit(30).toArray();
        open.forEach((x) => sw.postMessage({ type: "cache-page", url: `/phieu/${x.id}` }));
      } catch {}
    }, 10000);
    return () => clearTimeout(t);
  }, [cacheTickets]);
  return null;
}
