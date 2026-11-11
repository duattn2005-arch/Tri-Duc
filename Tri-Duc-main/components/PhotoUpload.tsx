"use client";

import { useState } from "react";
import { Camera } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { addPhoto } from "@/app/(app)/phieu/actions";

export function PhotoUpload({ ticketId }: { ticketId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(undefined);
    const supabase = createClient();
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) { setError("Chỉ nhận tệp ảnh"); continue; }
      if (file.size > 10 * 1024 * 1024) { setError("Ảnh tối đa 10MB"); continue; }
      const path = `${ticketId}/${crypto.randomUUID()}.${file.name.split(".").pop()?.toLowerCase() || "jpg"}`;
      const { error: upErr } = await supabase.storage.from("ticket-files").upload(path, file, { contentType: file.type });
      if (upErr) { setError("Không tải được ảnh lên, kiểm tra mạng rồi thử lại"); continue; }
      const res = await addPhoto(ticketId, path);
      if (res?.error) setError(res.error);
    }
    setBusy(false);
  }

  return (
    <div>
      <label className={`btn-outline cursor-pointer ${busy ? "opacity-50 pointer-events-none" : ""}`}>
        <Camera className="w-4 h-4" />
        {busy ? "Đang tải..." : "Thêm ảnh"}
        <input type="file" accept="image/*" capture="environment" multiple className="sr-only" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
      </label>
      {error && <p className="text-xs text-danger mt-2" role="alert">{error}</p>}
    </div>
  );
}
