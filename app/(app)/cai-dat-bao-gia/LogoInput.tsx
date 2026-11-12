"use client";

import { useRef, useState } from "react";
import { ImageUp, Loader2, RotateCcw } from "lucide-react";
import { toast } from "@/components/Toaster";
import { createClient } from "@/lib/supabase/client";

// Logo trên trang in: tải ảnh lên bucket công khai "branding", lưu đường dẫn vào ô ẩn (bấm Lưu cài đặt để áp dụng)
export function LogoInput({ name, value }: { name: string; value: string }) {
  const [url, setUrl] = useState(value);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="sm:col-span-2">
      <span className="label">Logo trên trang in (PNG nền trong / JPG / SVG)</span>
      <input type="hidden" name={name} value={url} />
      <div className="flex flex-wrap items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url || "/logo.png"} alt="Logo" className="h-12 w-auto rounded border border-line bg-white p-1" />
        <button type="button" className="btn-outline" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageUp className="w-4 h-4" />}Up logo
        </button>
        {url && <button type="button" className="btn-outline" onClick={() => setUrl("")}><RotateCcw className="w-4 h-4" />Dùng logo Trí Đức gốc</button>}
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        if (f.size > 2 * 1024 * 1024) return toast("Logo tối đa 2 MB", true);
        setBusy(true);
        const bucket = createClient().storage.from("branding");
        const path = `logo-${Date.now()}.${f.name.split(".").pop()?.toLowerCase() || "png"}`;
        const { error } = await bucket.upload(path, f, { contentType: f.type });
        setBusy(false);
        if (error) return toast("Không tải lên được logo", true);
        setUrl(bucket.getPublicUrl(path).data.publicUrl);
        toast("Đã tải logo lên – bấm Lưu cài đặt để áp dụng");
      }} />
    </div>
  );
}
