"use client";

import { useState } from "react";
import { Camera, Cpu, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { productImage } from "@/lib/catalog";

// Ảnh sản phẩm: tải lên bucket công khai "products", lưu đường dẫn vào ô ẩn `image` (lưu cùng form)
export function ProductImageInput({ value }: { value?: string | null }) {
  const [image, setImage] = useState(value ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const src = productImage({ image: image || null });

  async function onFile(file?: File) {
    if (!file) return;
    setError(undefined);
    if (!file.type.startsWith("image/")) return setError("Chỉ nhận tệp ảnh");
    if (file.size > 5 * 1024 * 1024) return setError("Ảnh tối đa 5MB");
    setBusy(true);
    const path = `${crypto.randomUUID()}.${file.name.split(".").pop()?.toLowerCase() || "jpg"}`;
    const { error: e } = await createClient().storage.from("products").upload(path, file, { contentType: file.type });
    if (e) setError("Không tải được ảnh lên, kiểm tra mạng rồi thử lại");
    else setImage(path);
    setBusy(false);
  }

  return (
    <div className="flex items-center gap-3">
      <input type="hidden" name="image" value={image} />
      <span className="w-20 h-20 rounded-xl bg-white border border-line flex items-center justify-center overflow-hidden shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src ? <img src={src} alt="" className="w-full h-full object-contain p-1" /> : <Cpu className="w-8 h-8 text-subtle" />}
      </span>
      <div className="flex flex-wrap gap-2">
        <label className={`btn-outline cursor-pointer ${busy ? "opacity-50 pointer-events-none" : ""}`}>
          <Camera className="w-4 h-4" />{busy ? "Đang tải..." : src ? "Đổi ảnh" : "Tải ảnh lên"}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {src && !busy && <button type="button" className="btn-outline text-danger" onClick={() => setImage("")}><Trash2 className="w-4 h-4" />Bỏ ảnh</button>}
        {error && <p className="w-full text-xs text-danger" role="alert">{error}</p>}
      </div>
    </div>
  );
}
