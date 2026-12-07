"use client";

import { Download, Eye } from "lucide-react";
import { toast } from "@/components/Toaster";
import { createClient } from "@/lib/supabase/client";

// Mở / tải 1 file Storage bằng link ký 10 phút
export function OpenFile({ bucket, path, download = false }: { bucket: string; path: string; download?: boolean }) {
  const name = path.split("/").pop()!;
  return (
    <button type="button" className="btn-outline px-2" title={download ? "Tải về" : "Mở"} aria-label={download ? `Tải ${name}` : `Mở ${name}`} onClick={async () => {
      const { data } = await createClient().storage.from(bucket).createSignedUrl(path, 600, download ? { download: name } : undefined);
      if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener"); else toast("Không mở được file", true);
    }}>{download ? <Download className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
  );
}
