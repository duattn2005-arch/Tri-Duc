"use client";

import { useState } from "react";
import { HardDriveDownload, Loader2 } from "lucide-react";
import { toast } from "@/components/Toaster";

// Chép file hồ sơ cũ từ Supabase Storage về ổ hosting (mỗi lượt 30 file, lặp tới khi xong; chạy lại không chép trùng)
export function MigrateFiles() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    let copied = 0;
    try {
      for (;;) {
        const res = await fetch("/api/files", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "migrate" }) });
        const r = await res.json();
        if (!res.ok) throw new Error(r.error || "Lỗi");
        copied += r.copied;
        setMsg(`Đã chép ${copied} file, còn ${r.left} / tổng ${r.total} file trên Supabase`);
        if (!r.left || !r.copied) break;
      }
      toast(`Xong: đã chép ${copied} file về hosting`);
    } catch (e) { toast(e instanceof Error ? e.message : "Không chép được", true); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-2">
      <button type="button" className="btn-primary" disabled={busy} onClick={run}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <HardDriveDownload className="w-4 h-4" />}Chép file cũ từ Supabase về hosting</button>
      {msg && <p className="text-sm text-muted">{msg}</p>}
    </div>
  );
}
