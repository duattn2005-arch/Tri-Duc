"use client";
import Link from "@/components/Link";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, WifiOff } from "lucide-react";
import { db } from "@/lib/offline/db";

const open = ["pending", "syncing", "failed", "conflict"];

// Trạng thái mạng + hàng đợi đồng bộ (dùng cho dải trạng thái, badge menu, chấm trên avatar)
export function useSyncState() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // Máy không mở được IndexedDB (chế độ riêng tư...) thì coi như 0, không làm hỏng cả khung app
  const ops = useLiveQuery(() => db.ops.where("status").anyOf(open).toArray().catch(() => []), [], []);
  const bad = ops.filter((o) => o.status === "failed" || o.status === "conflict").length;
  const syncing = ops.some((o) => o.status === "syncing");
  const waiting = ops.length - bad;
  return { online, bad, syncing, waiting };
}

// Dải nhỏ trên header: trạng thái mạng + số thao tác chờ đồng bộ, bấm để mở /dong-bo
export function SyncStatus() {
  const { online, bad, syncing, waiting } = useSyncState();
  let tone = "bg-soft text-muted";
  let icon = <CheckCircle2 className="w-3.5 h-3.5" />;
  let label = "Đã đồng bộ";
  if (bad) {
    tone = "bg-danger-soft text-danger";
    icon = <AlertTriangle className="w-3.5 h-3.5" />;
    label = `${bad} cần xử lý`;
  } else if (!online) {
    icon = <WifiOff className="w-3.5 h-3.5" />;
    label = waiting ? `Ngoại tuyến · ${waiting} chờ` : "Ngoại tuyến";
  } else if (syncing) {
    tone = "bg-primary-soft text-primary";
    icon = <RefreshCw className="w-3.5 h-3.5 animate-spin" />;
    label = "Đang đồng bộ";
  } else if (waiting) {
    tone = "bg-primary-soft text-primary";
    icon = <Clock className="w-3.5 h-3.5" />;
    label = `${waiting} chờ đồng bộ`;
  }

  return (
    <Link href="/dong-bo" className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-[13px] font-semibold whitespace-nowrap ${tone}`}>
      {icon}
      {label}
    </Link>
  );
}
