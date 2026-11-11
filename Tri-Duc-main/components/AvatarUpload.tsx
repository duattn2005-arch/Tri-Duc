"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { setAvatar } from "@/app/(app)/ky-thuat-vien/actions";
import { UserAvatar } from "./ui";

// Tải ảnh đại diện lên bucket "avatars" (thư mục = id người dùng), server lưu đường dẫn + xóa ảnh cũ
export function AvatarUpload({ id, name, path }: { id: string; name: string; path?: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function save(next: string | null) {
    const res = await setAvatar(id, next);
    if (res?.error) setError(res.error);
    else router.refresh();
  }

  async function onFile(file?: File) {
    if (!file) return;
    setError(undefined);
    if (!file.type.startsWith("image/")) return setError("Chỉ nhận tệp ảnh");
    if (file.size > 5 * 1024 * 1024) return setError("Ảnh tối đa 5MB");
    setBusy(true);
    const p = `${id}/${crypto.randomUUID()}.${file.name.split(".").pop()?.toLowerCase() || "jpg"}`;
    const { error: upErr } = await createClient().storage.from("avatars").upload(p, file, { contentType: file.type });
    if (upErr) setError("Không tải được ảnh lên, kiểm tra mạng rồi thử lại");
    else await save(p);
    setBusy(false);
  }

  return (
    <div className="flex items-center gap-4">
      <UserAvatar name={name} path={path} size={72} />
      <div className="flex flex-wrap gap-2">
        <label className={`btn-outline cursor-pointer ${busy ? "opacity-50 pointer-events-none" : ""}`}>
          <Camera className="w-4 h-4" />{busy ? "Đang tải..." : path ? "Đổi ảnh" : "Tải ảnh lên"}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {path && !busy && (
          <button type="button" className="btn-outline text-danger" onClick={async () => { if (confirm("Xóa ảnh đại diện?")) { setBusy(true); await save(null); setBusy(false); } }}>
            <Trash2 className="w-4 h-4" />Xóa ảnh
          </button>
        )}
        {error && <p className="w-full text-xs text-danger" role="alert">{error}</p>}
      </div>
    </div>
  );
}
