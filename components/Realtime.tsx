"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toast } from "./Toaster";

// Phiếu hoặc thông báo thay đổi ở nơi khác -> làm mới dữ liệu trang đang xem; thông báo mới -> hiện toast
export function Realtime({ userId }: { userId: string }) {
  const router = useRouter();
  const path = usePathname();
  // Trang có hiện phiếu sửa chữa / thông báo
  const live = path === "/" || ["/phieu", "/lich", "/thong-bao", "/thiet-bi", "/bao-tri"].some((p) => path.startsWith(p));
  useEffect(() => {
    if (!live) return;
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => router.refresh(), 400); };
    const channel = supabase
      .channel(`app-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, (p) => {
        const n = p.new as { title?: string };
        if (n.title) toast(`🔔 ${n.title}`);
        refresh();
      })
      .subscribe();
    return () => { clearTimeout(timer); supabase.removeChannel(channel); };
  }, [router, userId, live]);
  return null;
}
