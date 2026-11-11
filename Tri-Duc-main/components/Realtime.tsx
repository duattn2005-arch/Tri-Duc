"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toast } from "./Toaster";

// Phiếu hoặc thông báo thay đổi ở nơi khác -> làm mới dữ liệu trang đang xem; thông báo mới -> hiện toast
export function Realtime({ userId }: { userId: string }) {
  const router = useRouter();
  useEffect(() => {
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
  }, [router, userId]);
  return null;
}
