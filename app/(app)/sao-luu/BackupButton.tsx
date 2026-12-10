"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DatabaseBackup, Loader2 } from "lucide-react";
import { toast } from "@/components/Toaster";

// Sao lưu ngay toàn bộ dữ liệu lên hosting (lib/backup.ts), xong thì danh sách bản sao lưu tự làm mới
export function BackupButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="btn-primary" disabled={busy} onClick={async () => {
      setBusy(true);
      try {
        const res = await fetch("/api/sao-luu", { method: "POST" });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error);
        toast(`Đã sao lưu: ${body.name}`);
        router.refresh();
      } catch (e) {
        toast(e instanceof Error && e.message ? `Sao lưu lỗi: ${e.message}` : "Sao lưu lỗi, thử lại sau", true);
      } finally {
        setBusy(false);
      }
    }}>
      {busy ? <><Loader2 className="w-4 h-4 animate-spin" />Đang sao lưu…</> : <><DatabaseBackup className="w-4 h-4" />Sao lưu ngay</>}
    </button>
  );
}
